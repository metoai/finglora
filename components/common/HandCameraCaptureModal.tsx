'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  RotateCcw,
  Check,
  X,
  UploadCloud,
  FlipHorizontal,
  Loader2,
  AlertCircle,
  Flashlight,
} from 'lucide-react';
import { isSupportedImageFile } from '@/lib/imageUpload';

interface HandCameraCaptureModalProps {
  isOpen: boolean;
  purpose?: 'hand' | 'inspiration';
  onClose: () => void;
  onCaptureHand: (dataUrl: string) => void;
  onUploadFileFallback?: (file: File) => void;
}

export function HandCameraCaptureModal({
  isOpen,
  purpose = 'hand',
  onClose,
  onCaptureHand,
  onUploadFileFallback,
}: HandCameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequest = useRef(0);
  const fileFallbackInputRef = useRef<HTMLInputElement>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'starting' | 'live' | 'captured' | 'error'>('starting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const takingInspirationPhoto = purpose === 'inspiration';
  const uploadLabel = takingInspirationPhoto ? 'Choose Nail Photo' : 'Upload Photo';

  // Stop current active media stream tracks & turn off hardware torch if active
  const stopStream = useCallback(() => {
    cameraRequest.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          if (track.kind === 'video' && typeof track.applyConstraints === 'function') {
            void track.applyConstraints({ advanced: [{ torch: false } as MediaTrackConstraintSet & { torch?: boolean }] }).catch(() => {});
          }
        } catch {
          // ignore
        }
        track.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  // Initialize and start live camera stream
  const startCamera = useCallback(async (mode: 'environment' | 'user') => {
    stopStream();
    const request = cameraRequest.current;
    setCameraState('starting');
    setErrorMessage(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraState('error');
      setErrorMessage('Camera is not supported on this browser or device.');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
      } catch (error) {
        if (request !== cameraRequest.current) return;
        if (!(error instanceof DOMException) || error.name !== 'OverconstrainedError') throw error;
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (request !== cameraRequest.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;

      // Detect hardware flashlight / torch capability (primarily Android Chrome rear camera)
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
        try {
          const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
          setTorchSupported(Boolean(caps?.torch));
        } catch {
          setTorchSupported(false);
        }
      } else {
        setTorchSupported(false);
      }
      setTorchOn(false);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      if (request === cameraRequest.current) setCameraState('live');
    } catch (err: unknown) {
      if (request !== cameraRequest.current) return;
      setCameraState('error');
      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        setErrorMessage('Camera access was denied. Please allow camera permissions in your browser or upload a photo from your gallery.');
      } else {
        setErrorMessage('Unable to connect to your camera. Please check your device camera or upload a photo.');
      }
    }
  }, [stopStream]);

  // Toggle hardware flashlight on/off when supported
  const handleToggleTorch = async () => {
    const videoTrack = streamRef.current?.getVideoTracks()[0];
    if (!videoTrack || !torchSupported) return;
    const next = !torchOn;
    try {
      await videoTrack.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet & { torch?: boolean }],
      });
      setTorchOn(next);
    } catch {
      setTorchOn(false);
      setTorchSupported(false);
    }
  };

  // Handle modal open/close lifecycle
  useEffect(() => {
    if (isOpen) {
      setCapturedDataUrl(null);
      startCamera(facingMode);
    } else {
      stopStream();
      setCapturedDataUrl(null);
      setCameraState('starting');
    }

    return () => {
      stopStream();
    };
  }, [isOpen, facingMode, startCamera, stopStream]);

  // Flip camera between environment (rear) and user (front)
  const handleToggleFacingMode = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
  };

  // Capture current video frame to canvas (scaled cleanly to max 1024px for fast AI try-on)
  const handleSnapPhoto = () => {
    if (!videoRef.current || videoRef.current.videoWidth === 0) return;

    const video = videoRef.current;
    const maxDim = 1024;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // If using user-facing camera, mirror the frame horizontally so it looks natural
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);

    setCapturedDataUrl(dataUrl);
    setCameraState('captured');
  };

  // Retake photo: clear snapshot and resume live camera
  const handleRetake = () => {
    setCapturedDataUrl(null);
    setCameraState('live');
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    } else {
      startCamera(facingMode);
    }
  };

  // Confirm photo: use captured snapshot
  const handleConfirmPhoto = () => {
    if (!capturedDataUrl) return;
    onCaptureHand(capturedDataUrl);
    stopStream();
    onClose();
  };

  // Handle file fallback
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!isSupportedImageFile(file)) {
      stopStream();
      setCameraState('error');
      setErrorMessage('Images only. Please choose a JPG, PNG, or WebP image.');
      return;
    }

    if (onUploadFileFallback) {
      stopStream();
      onUploadFileFallback(file);
      onClose();
      return;
    }

    const request = cameraRequest.current;
    const reader = new FileReader();
    reader.onload = () => {
      if (request !== cameraRequest.current || typeof reader.result !== 'string') return;
      stopStream();
      onCaptureHand(reader.result);
      onClose();
    };
    reader.onerror = () => {
      if (request !== cameraRequest.current) return;
      stopStream();
      setCameraState('error');
      setErrorMessage('Could not read that photo. Try choosing it again.');
    };
    reader.readAsDataURL(file);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0a09]/85 p-4">
      <input
        ref={fileFallbackInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={takingInspirationPhoto ? 'Photograph nail look' : 'Take photo'}
        className="relative flex w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-[#efe9de]/10 bg-[#161513] text-[#efe9de] shadow-2xl sm:max-w-md"
      >
        {/* Top bar */}
        <div className="flex h-12 items-center justify-between border-b border-[#efe9de]/8 bg-[#161513] px-4">
          <span className="text-sm font-medium text-[#efe9de]">
            {cameraState === 'captured' ? 'Review Photo' : 'Take Photo'}
          </span>

          <div className="flex items-center gap-2">
            {cameraState === 'live' && torchSupported && (
              <button
                type="button"
                onClick={handleToggleTorch}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A] ${
                  torchOn
                    ? 'border-[#efe9de] bg-[#efe9de] text-[#161513]'
                    : 'border-[#efe9de]/10 bg-[#262421] text-[#efe9de] hover:bg-[#312e2a]'
                }`}
                title={torchOn ? 'Turn off flash' : 'Turn on flash'}
                aria-label={torchOn ? 'Turn off flash' : 'Turn on flash'}
              >
                <Flashlight className="size-4" strokeWidth={1.5} />
                <span>{torchOn ? 'On' : 'Flash'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                stopStream();
                onClose();
              }}
              className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#efe9de]/10 bg-[#262421] text-[#aaa398] transition-colors hover:bg-[#312e2a] hover:text-[#efe9de] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A]"
              aria-label="Close camera"
              title="Close"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Unobstructed viewfinder */}
        <div className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden bg-[#0d0c0b]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover transition-opacity duration-150 ${
              cameraState === 'live' ? 'opacity-100' : 'pointer-events-none absolute opacity-0'
            } ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
          />

          {cameraState === 'captured' && capturedDataUrl && (
            <img
              src={capturedDataUrl}
              alt={takingInspirationPhoto ? 'Captured nail look' : 'Captured photo'}
              className="h-full w-full object-cover"
            />
          )}

          {cameraState === 'starting' && (
            <div className="flex flex-col items-center justify-center gap-3 text-[#aaa398]">
              <Loader2 className="size-6 animate-spin text-[#E0246A]" strokeWidth={1.75} />
              <span className="text-xs font-medium">Starting camera</span>
            </div>
          )}

          {cameraState === 'error' && (
            <div className="max-w-xs space-y-4 p-6 text-center">
              <div className="mx-auto grid size-10 place-items-center rounded-xl border border-[#efe9de]/10 bg-[#262421] text-[#aaa398]">
                <AlertCircle className="size-5" strokeWidth={1.5} />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-medium text-[#efe9de]">Camera unavailable</h4>
                <p className="text-xs leading-relaxed text-[#aaa398]">
                  {errorMessage || 'Could not start your device camera.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileFallbackInputRef.current?.click()}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E0246A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#be185d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A]"
              >
                <UploadCloud className="size-4" strokeWidth={1.5} />
                <span>{uploadLabel}</span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom controls */}
        <div className="border-t border-[#efe9de]/8 bg-[#161513] px-6 py-4">
          {cameraState === 'captured' ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#efe9de]/10 bg-[#262421] px-4 text-sm font-medium text-[#efe9de] transition-colors hover:bg-[#312e2a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A]"
              >
                <RotateCcw className="size-4 text-[#aaa398]" strokeWidth={1.5} />
                <span>Retake</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmPhoto}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E0246A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#be185d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A]"
              >
                <Check className="size-4" strokeWidth={1.75} />
                <span>Use Photo</span>
              </button>
            </div>
          ) : cameraState === 'live' ? (
            <div className="flex items-center justify-between px-2">
              <button
                type="button"
                onClick={() => fileFallbackInputRef.current?.click()}
                className="grid size-11 cursor-pointer place-items-center rounded-xl border border-[#efe9de]/10 bg-[#262421] text-[#efe9de] transition-colors hover:bg-[#312e2a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A]"
                aria-label={uploadLabel}
                title={uploadLabel}
              >
                <UploadCloud className="size-[18px]" strokeWidth={1.5} />
              </button>

              <button
                type="button"
                onClick={handleSnapPhoto}
                className="size-16 cursor-pointer rounded-full border-2 border-[#efe9de]/80 p-1 transition-[transform,border-color] duration-100 hover:border-[#efe9de] active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A]"
                aria-label="Capture photo"
                title="Capture photo"
              >
                <span className="block size-full rounded-full bg-[#efe9de] transition-colors hover:bg-white" />
              </button>

              <button
                type="button"
                onClick={handleToggleFacingMode}
                className="grid size-11 cursor-pointer place-items-center rounded-xl border border-[#efe9de]/10 bg-[#262421] text-[#efe9de] transition-colors hover:bg-[#312e2a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A]"
                aria-label="Flip camera"
                title="Flip camera"
              >
                <FlipHorizontal className="size-[18px]" strokeWidth={1.5} />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs font-medium text-[#aaa398]">
              <button
                type="button"
                onClick={() => fileFallbackInputRef.current?.click()}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2 transition-colors hover:text-[#efe9de] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A]"
              >
                <UploadCloud className="size-4" strokeWidth={1.5} />
                <span>Upload from device</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopStream();
                  onClose();
                }}
                className="h-9 cursor-pointer rounded-lg px-2 transition-colors hover:text-[#efe9de] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0246A]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
