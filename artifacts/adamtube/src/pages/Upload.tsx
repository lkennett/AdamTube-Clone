import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useCreateVideo, useRequestUploadUrl } from "@workspace/api-client-react";
import { Show, useUser } from "@clerk/react";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Upload as UploadIcon, Video, Pencil, CheckCircle2, AlertCircle, X } from "lucide-react";

type UploadStep = "select" | "details" | "uploading" | "done" | "error";

interface UploadState {
  videoFile: File | null;
  thumbnailFile: File | null;   // null = use auto-captured frame
  autoThumbnailFile: File | null; // the canvas-captured frame
  thumbnailPreviewUrl: string | null; // shown in UI (auto or custom)
  videoPath: string | null;
  thumbnailPath: string | null;
  progress: number;
  duration: number | null;
}

const THUMBNAIL_WIDTH = 1280;
const THUMBNAIL_HEIGHT = 720;

/** Seeks a video element to `seekTime` and resolves once the frame is ready. */
async function seekVideo(vid: HTMLVideoElement, seekTime: number): Promise<void> {
  return new Promise((resolve) => {
    const onSeeked = () => { vid.removeEventListener("seeked", onSeeked); resolve(); };
    vid.addEventListener("seeked", onSeeked);
    vid.currentTime = seekTime;
  });
}

/** Captures a JPEG frame from a File at the given time offset (seconds). */
async function captureFrame(file: File, seekSec: number): Promise<File> {
  const url = URL.createObjectURL(file);
  const vid = document.createElement("video");
  vid.preload = "metadata";
  vid.muted = true;

  await new Promise<void>((resolve, reject) => {
    vid.onloadedmetadata = () => resolve();
    vid.onerror = () => reject(new Error("Could not load video"));
    vid.src = url;
  });

  const safeSeek = Math.min(seekSec, vid.duration * 0.9);
  await seekVideo(vid, safeSeek);

  const canvas = document.createElement("canvas");
  canvas.width = THUMBNAIL_WIDTH;
  canvas.height = THUMBNAIL_HEIGHT;
  const ctx = canvas.getContext("2d")!;

  // Letter-box / pillar-box to preserve aspect ratio
  const vw = vid.videoWidth || THUMBNAIL_WIDTH;
  const vh = vid.videoHeight || THUMBNAIL_HEIGHT;
  const scale = Math.min(THUMBNAIL_WIDTH / vw, THUMBNAIL_HEIGHT / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const dx = (THUMBNAIL_WIDTH - dw) / 2;
  const dy = (THUMBNAIL_HEIGHT - dh) / 2;

  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);
  ctx.drawImage(vid, dx, dy, dw, dh);

  URL.revokeObjectURL(url);

  return new Promise<File>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) { reject(new Error("Canvas capture failed")); return; }
        resolve(new File([blob], "thumbnail.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.92,
    );
  });
}

export default function Upload() {
  const [, setLocation] = useLocation();
  const { user } = useUser();
  const [step, setStep] = useState<UploadStep>("select");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [capturingThumb, setCapturingThumb] = useState(false);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const [uploadState, setUploadState] = useState<UploadState>({
    videoFile: null,
    thumbnailFile: null,
    autoThumbnailFile: null,
    thumbnailPreviewUrl: null,
    videoPath: null,
    thumbnailPath: null,
    progress: 0,
    duration: null,
  });
  const [errorMsg, setErrorMsg] = useState("");

  const requestUploadUrl = useRequestUploadUrl();
  const createVideo = useCreateVideo();

  const handleVideoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const newTitle = title || file.name.replace(/\.[^/.]+$/, "");
    setTitle(newTitle);
    setUploadState((s) => ({ ...s, videoFile: file }));
    setStep("details");

    // Kick off auto-thumbnail capture asynchronously
    setCapturingThumb(true);
    try {
      const thumbFile = await captureFrame(file, 5);
      const previewUrl = URL.createObjectURL(thumbFile);
      setUploadState((s) => ({
        ...s,
        autoThumbnailFile: thumbFile,
        // Only apply if user hasn't already picked a custom one
        thumbnailFile: s.thumbnailFile ?? null,
        thumbnailPreviewUrl: s.thumbnailPreviewUrl ?? previewUrl,
      }));
    } catch {
      // Silently ignore — thumbnail is optional
    } finally {
      setCapturingThumb(false);
    }
  };

  const handleCustomThumbnailSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setUploadState((s) => ({ ...s, thumbnailFile: file, thumbnailPreviewUrl: previewUrl }));
  };

  const handleClearCustomThumbnail = () => {
    // Revert to auto-captured thumbnail
    const autoUrl = uploadState.autoThumbnailFile
      ? URL.createObjectURL(uploadState.autoThumbnailFile)
      : null;
    setUploadState((s) => ({
      ...s,
      thumbnailFile: null,
      thumbnailPreviewUrl: autoUrl,
    }));
    if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
  };

  const uploadFile = async (file: File, onProgress: (p: number) => void): Promise<string> => {
    const urlData = await new Promise<{ uploadURL: string; objectPath: string }>((resolve, reject) => {
      requestUploadUrl.mutate(
        { data: { name: file.name, size: file.size, contentType: file.type } },
        {
          onSuccess: (data) => resolve(data as { uploadURL: string; objectPath: string }),
          onError: reject,
        },
      );
    });

    const xhr = new XMLHttpRequest();
    await new Promise<void>((resolve, reject) => {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed")));
      xhr.onerror = () => reject(new Error("Network error"));
      xhr.open("PUT", urlData.uploadURL);
      xhr.setRequestHeader("Content-Type", file.type);
      xhr.send(file);
    });

    return urlData.objectPath;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadState.videoFile || !user || !title.trim()) return;
    setStep("uploading");

    try {
      setUploadState((s) => ({ ...s, progress: 0 }));

      // 1. Upload video (0–75%)
      const videoPath = await uploadFile(uploadState.videoFile, (p) =>
        setUploadState((s) => ({ ...s, progress: Math.round(p * 0.75) })),
      );

      // 2. Upload thumbnail — prefer custom, fall back to auto-captured (75–92%)
      const thumbFile = uploadState.thumbnailFile ?? uploadState.autoThumbnailFile;
      let thumbnailPath: string | null = null;
      if (thumbFile) {
        thumbnailPath = await uploadFile(thumbFile, (p) =>
          setUploadState((s) => ({ ...s, progress: 75 + Math.round(p * 0.17) })),
        );
      }

      setUploadState((s) => ({ ...s, progress: 95, videoPath, thumbnailPath }));

      // 3. Get video duration
      let duration: number | null = null;
      try {
        duration = await new Promise<number>((resolve) => {
          const vid = document.createElement("video");
          vid.preload = "metadata";
          vid.onloadedmetadata = () => resolve(Math.round(vid.duration));
          vid.onerror = () => resolve(0);
          vid.src = URL.createObjectURL(uploadState.videoFile!);
        });
      } catch {}

      // 4. Create video record
      await new Promise<void>((resolve, reject) => {
        createVideo.mutate(
          {
            data: {
              title: title.trim(),
              description: description.trim() || null,
              videoPath,
              thumbnailPath,
              userId: user.id,
              userName: user.fullName || user.username || "User",
              userAvatarUrl: user.imageUrl || null,
              duration,
            },
          },
          { onSuccess: () => resolve(), onError: reject },
        );
      });

      setUploadState((s) => ({ ...s, progress: 100 }));
      setStep("done");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upload failed");
      setStep("error");
    }
  };

  const hasCustomThumbnail = !!uploadState.thumbnailFile;
  const thumbnailPreview = uploadState.thumbnailPreviewUrl;

  return (
    <Layout>
      <Show when="signed-out">
        <div className="flex h-[60vh] flex-col items-center justify-center text-center">
          <UploadIcon className="h-12 w-12 text-muted-foreground mb-3" />
          <h2 className="text-xl font-semibold">Sign in to upload</h2>
          <p className="text-muted-foreground mt-1 mb-4">You need an account to share videos</p>
          <Button className="rounded-full" onClick={() => setLocation("/sign-in")}>
            Sign in
          </Button>
        </div>
      </Show>

      <Show when="signed-in">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-2xl font-bold mb-8">Upload video</h1>

          {/* ── Step: select ── */}
          {step === "select" && (
            <label
              htmlFor="video-input"
              className="flex flex-col items-center justify-center w-full h-64 border-2 border-dashed border-border rounded-2xl cursor-pointer hover:bg-muted/40 transition-colors"
            >
              <Video className="h-12 w-12 text-muted-foreground mb-3" />
              <p className="font-semibold text-foreground">Select video to upload</p>
              <p className="text-sm text-muted-foreground mt-1">Or drag and drop a video file</p>
              <p className="text-xs text-muted-foreground mt-3">MP4, MOV, WebM — up to 2GB</p>
              <input
                id="video-input"
                type="file"
                accept="video/*"
                className="hidden"
                onChange={handleVideoSelect}
                data-testid="input-video"
              />
            </label>
          )}

          {/* ── Step: details ── */}
          {step === "details" && (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* File info row */}
              <div className="flex items-center gap-3 p-4 bg-muted/40 rounded-xl">
                <Video className="h-8 w-8 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{uploadState.videoFile?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {((uploadState.videoFile?.size ?? 0) / 1024 / 1024).toFixed(1)} MB
                  </p>
                </div>
              </div>

              {/* Thumbnail preview */}
              <div className="space-y-2">
                <Label>Thumbnail</Label>
                <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-muted border">
                  {capturingThumb && !thumbnailPreview ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                      <span className="text-xs">Generating thumbnail…</span>
                    </div>
                  ) : thumbnailPreview ? (
                    <img
                      src={thumbnailPreview}
                      alt="Thumbnail preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-xs">
                      No thumbnail
                    </div>
                  )}

                  {/* Badge: Auto / Custom */}
                  {thumbnailPreview && (
                    <span className="absolute top-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {hasCustomThumbnail ? "Custom" : "Auto"}
                    </span>
                  )}

                  {/* Action buttons overlaid on the image */}
                  <div className="absolute bottom-2 right-2 flex gap-2">
                    <label
                      htmlFor="thumbnail-input"
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-black/60 px-3 py-1.5 text-xs font-medium text-white hover:bg-black/80 transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {hasCustomThumbnail ? "Change" : "Custom"}
                    </label>

                    {hasCustomThumbnail && (
                      <button
                        type="button"
                        onClick={handleClearCustomThumbnail}
                        className="flex items-center gap-1.5 rounded-lg bg-black/60 px-3 py-1.5 text-xs font-medium text-white hover:bg-black/80 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reset
                      </button>
                    )}
                  </div>

                  <input
                    ref={thumbnailInputRef}
                    id="thumbnail-input"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleCustomThumbnailSelect}
                    data-testid="input-thumbnail"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {hasCustomThumbnail
                    ? "Using your custom thumbnail — click Reset to go back to the auto-generated one."
                    : "Thumbnail auto-generated from the video. Click Custom to use your own image."}
                </p>
              </div>

              {/* Title */}
              <div className="space-y-2">
                <Label htmlFor="title">Title (required)</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Add a title that describes your video"
                  required
                  maxLength={100}
                  data-testid="input-title"
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell viewers about your video"
                  rows={4}
                  className="resize-none"
                  data-testid="input-description"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full flex-1"
                  onClick={() => setStep("select")}
                >
                  Back
                </Button>
                <Button
                  type="submit"
                  className="rounded-full flex-1 bg-primary hover:bg-primary/90 text-white"
                  disabled={!title.trim() || capturingThumb}
                  data-testid="button-upload"
                >
                  {capturingThumb ? "Generating thumbnail…" : "Upload"}
                </Button>
              </div>
            </form>
          )}

          {/* ── Step: uploading ── */}
          {step === "uploading" && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <UploadIcon className="h-12 w-12 text-primary mb-4 animate-pulse" />
              <h2 className="text-xl font-semibold mb-2">Uploading your video…</h2>
              <p className="text-muted-foreground text-sm mb-6">Please don't close this tab</p>
              <div className="w-full max-w-sm">
                <Progress value={uploadState.progress} className="h-2" />
                <p className="text-sm text-muted-foreground mt-2">{uploadState.progress}%</p>
              </div>
            </div>
          )}

          {/* ── Step: done ── */}
          {step === "done" && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <CheckCircle2 className="h-16 w-16 text-green-500 mb-4" />
              <h2 className="text-2xl font-bold mb-2">Upload complete!</h2>
              <p className="text-muted-foreground mb-6">Your video is now available on AdamTube</p>
              <div className="flex gap-3">
                <Button variant="outline" className="rounded-full" onClick={() => setLocation("/")}>
                  Go to home
                </Button>
                <Button
                  className="rounded-full bg-primary hover:bg-primary/90 text-white"
                  onClick={() => {
                    setStep("select");
                    setTitle("");
                    setDescription("");
                    setUploadState({
                      videoFile: null,
                      thumbnailFile: null,
                      autoThumbnailFile: null,
                      thumbnailPreviewUrl: null,
                      videoPath: null,
                      thumbnailPath: null,
                      progress: 0,
                      duration: null,
                    });
                  }}
                >
                  Upload another
                </Button>
              </div>
            </div>
          )}

          {/* ── Step: error ── */}
          {step === "error" && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <AlertCircle className="h-16 w-16 text-destructive mb-4" />
              <h2 className="text-2xl font-bold mb-2">Upload failed</h2>
              <p className="text-muted-foreground mb-6">{errorMsg}</p>
              <Button className="rounded-full" onClick={() => setStep("details")}>
                Try again
              </Button>
            </div>
          )}
        </div>
      </Show>
    </Layout>
  );
}
