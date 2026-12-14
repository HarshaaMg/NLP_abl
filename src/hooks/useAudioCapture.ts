import { useCallback, useEffect, useRef, useState } from 'react';
import type { TranscribeResponse } from '../types/nlp';

interface UseAudioCaptureOptions {
  onTranscribed: (result: TranscribeResponse) => void;
}

export function useAudioCapture({ onTranscribed }: UseAudioCaptureOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopTimer();
      stopTracks();
    };
  }, [stopTimer, stopTracks]);

  const sendAudioToServer = useCallback(
    async (fileOrBlob: Blob, fileName: string) => {
      setIsTranscribing(true);
      setAudioError(null);
      try {
        const formData = new FormData();
        formData.append('audio', fileOrBlob, fileName);

        const res = await fetch('/api/transcribe', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not transcribe audio.');
        }
        onTranscribed(data as TranscribeResponse);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Transcription failed.';
        setAudioError(msg);
      } finally {
        setIsTranscribing(false);
      }
    },
    [onTranscribed]
  );

  const startDictation = useCallback(async () => {
    setAudioError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setAudioError('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4'];
      const chosenMime =
        mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopTimer();
        stopTracks();
        const blobType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];
        if (blob.size > 0) {
          const ext = blobType.includes('ogg') ? 'ogg' : blobType.includes('mp4') ? 'm4a' : 'webm';
          void sendAudioToServer(blob, `gujarati-dictation.${ext}`);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      stopTracks();
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Please allow microphone access or upload an audio file.'
          : 'Could not start microphone recording.';
      setAudioError(msg);
    }
  }, [sendAudioToServer, stopTimer, stopTracks]);

  const stopDictation = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  const toggleDictation = useCallback(() => {
    if (isRecording) {
      stopDictation();
    } else {
      void startDictation();
    }
  }, [isRecording, startDictation, stopDictation]);

  const uploadAudioFile = useCallback(
    async (file: File) => {
      if (!file) return;
      await sendAudioToServer(file, file.name);
    },
    [sendAudioToServer]
  );

  return {
    isRecording,
    isTranscribing,
    recordingSeconds,
    audioError,
    clearAudioError: () => setAudioError(null),
    toggleDictation,
    uploadAudioFile,
  };
}
