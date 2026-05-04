import { useState } from "react";
import { useLocation } from "wouter";
import { useCreateVideo, useRequestUploadUrl } from "@workspace/api-client-react";
import { Show, useUser } from "@clerk/react";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Upload as UploadIcon, Video, Image, CheckCircle2, AlertCircle } from "lucide-react";

type UploadStep = "select" | "details" | "uploading" | "done" | "error";

interface UploadState {
  videoFile: File | null;
  thumbnailFile: File | null;
  videoPath: string | null;
  thumbnailPath: string | null;
  progress: number;
}

export default function Upload() {
  const [, setLocation] = useLocation();
  const { user } = useUser();
  const [step, setStep] = useState<UploadStep>("select");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [uploadState, setUploadState] = useState<UploadState>({
    videoFile: null,
    thumbnailFile: null,
    videoPath: null,
    thumbnailPath: null,
    progress: 0,
  });
  const [errorMsg, setErrorMsg] = useState("");

  const requestUploadUrl = useRequestUploadUrl();
  const createVideo = useCreateVideo();

  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadState((s) => ({ ...s, videoFile: file }));
    if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
    setStep("details");
  };

  const handleThumbnailSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadState((s) => ({ ...s, thumbnailFile: file }));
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
      const videoPath = await uploadFile(uploadState.videoFile, (p) =>
        setUploadState((s) => ({ ...s, progress: Math.round(p * 0.8) })),
      );

      let thumbnailPath: string | null = null;
      if (uploadState.thumbnailFile) {
        thumbnailPath = await uploadFile(uploadState.thumbnailFile, (p) =>
          setUploadState((s) => ({ ...s, progress: 80 + Math.round(p * 0.15) })),
        );
      }

      setUploadState((s) => ({ ...s, progress: 95, videoPath, thumbnailPath }));

      // Get video duration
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

          {step === "details" && (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Video preview info */}
              <div className="flex items-center gap-3 p-4 bg-muted/40 rounded-xl">
                <Video className="h-8 w-8 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{uploadState.videoFile?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {((uploadState.videoFile?.size ?? 0) / 1024 / 1024).toFixed(1)} MB
                  </p>
                </div>
              </div>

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

              <div className="space-y-2">
                <Label htmlFor="thumbnail">Thumbnail (optional)</Label>
                <label
                  htmlFor="thumbnail"
                  className="flex items-center gap-3 p-4 border border-dashed rounded-xl cursor-pointer hover:bg-muted/40 transition-colors"
                >
                  <Image className="h-6 w-6 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">
                      {uploadState.thumbnailFile ? uploadState.thumbnailFile.name : "Upload thumbnail"}
                    </p>
                    <p className="text-xs text-muted-foreground">JPG, PNG, or GIF (recommended 1280x720)</p>
                  </div>
                  <input
                    id="thumbnail"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleThumbnailSelect}
                    data-testid="input-thumbnail"
                  />
                </label>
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
                  disabled={!title.trim()}
                  data-testid="button-upload"
                >
                  Upload
                </Button>
              </div>
            </form>
          )}

          {step === "uploading" && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <UploadIcon className="h-12 w-12 text-primary mb-4 animate-pulse" />
              <h2 className="text-xl font-semibold mb-2">Uploading your video...</h2>
              <p className="text-muted-foreground text-sm mb-6">Please don't close this tab</p>
              <div className="w-full max-w-sm">
                <Progress value={uploadState.progress} className="h-2" />
                <p className="text-sm text-muted-foreground mt-2">{uploadState.progress}%</p>
              </div>
            </div>
          )}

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
                    setUploadState({ videoFile: null, thumbnailFile: null, videoPath: null, thumbnailPath: null, progress: 0 });
                  }}
                >
                  Upload another
                </Button>
              </div>
            </div>
          )}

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
