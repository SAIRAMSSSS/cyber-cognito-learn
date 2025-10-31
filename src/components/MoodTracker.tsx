// mood_tracker_frontend/src/MoodTracker.tsx
import React, { useState, useEffect, useRef } from 'react';
import { Smile, Frown, Meh, TrendingUp, Activity, Mic, Camera } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface EmotionData {
  fer_emotion: string;
  ver_emotion: string;
  engagement: number;
  attention: number;
}

const getMoodIcon = (mood: string) => {
  const lowerMood = mood.toLowerCase();
  if (lowerMood.includes('happy') || lowerMood.includes('surprise')) {
    return { Icon: Smile, color: 'text-green-400' };
  }
  if (lowerMood.includes('sad') || lowerMood.includes('fear') || lowerMood.includes('stress')) {
    return { Icon: Frown, color: 'text-red-400' };
  }
  return { Icon: Meh, color: 'text-yellow-400' };
};

export const MoodTracker: React.FC = () => {
  const [emotionData, setEmotionData] = useState<EmotionData>({
    fer_emotion: 'neutral',
    ver_emotion: 'neutral',
    engagement: 50,
    attention: 50
  });
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Start camera
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setVideoStream(stream);
      setIsCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (videoStream) {
      videoStream.getTracks().forEach(track => track.stop());
      setVideoStream(null);
      setIsCameraOn(false);
    }
  };

  // Process video frames for FER
  useEffect(() => {
    if (!isCameraOn || !videoRef.current) return;

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const video = videoRef.current;

    const processFrame = async () => {
      if (video && context && video.videoWidth > 0) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0);

        const imageData = canvas.toDataURL('image/jpeg', 0.8);

        try {
          const response = await fetch('http://localhost:8000/process_frame', {
            method: 'POST',
            body: new URLSearchParams({ image_data: imageData })
          });
          const data = await response.json();
          setEmotionData(prev => ({ ...prev, fer_emotion: data.emotion }));
        } catch (error) {
          console.error('Error processing frame:', error);
        }
      }
    };

    const interval = setInterval(processFrame, 1000); // Process every second
    return () => clearInterval(interval);
  }, [isCameraOn]);

  // Fetch voice emotions from backend
  useEffect(() => {
    const fetchVoiceEmotions = async () => {
      try {
        const response = await fetch('http://localhost:8000/emotions');
        const data = await response.json();
        setEmotionData(prev => ({ ...prev, ver_emotion: data.ver_emotion }));
      } catch (error) {
        console.error('Error fetching voice emotions:', error);
      }
    };

    fetchVoiceEmotions();
    const interval = setInterval(fetchVoiceEmotions, 2000); // Update every 2 seconds
    return () => clearInterval(interval);
  }, []);

  // Start voice recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      setMediaRecorder(recorder);

      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        chunks.push(event.data);
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: 'audio/wav' });
        const formData = new FormData();
        formData.append('file', blob, 'recording.wav');

        try {
          const response = await fetch('http://localhost:8000/voice_emotion', {
            method: 'POST',
            body: formData
          });
          const data = await response.json();
          console.log('Voice emotion result:', data);
        } catch (error) {
          console.error('Error uploading voice:', error);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error starting recording:', error);
    }
  };

  // Stop voice recording
  const stopRecording = () => {
    if (mediaRecorder) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  // Logic to combine FER and VER into a single state
  let combinedMood: string;
  if (emotionData.fer_emotion.toLowerCase() === 'happy' && emotionData.ver_emotion.toLowerCase() === 'happy') {
    combinedMood = 'Delighted';
  } else if (emotionData.fer_emotion.toLowerCase() === 'sad' && emotionData.ver_emotion.toLowerCase() === 'sad') {
    combinedMood = 'Stressed';
  } else {
    combinedMood = emotionData.fer_emotion;
  }

  const { Icon: MoodIcon } = getMoodIcon(combinedMood);

  return (
    <Card className="cyber-card">
      <CardHeader>
        <CardTitle className="text-2xl gradient-text">Mood & Engagement</CardTitle>
        <CardDescription>Real-time emotional state tracking</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Camera Feed */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-foreground/80 flex items-center gap-2">
              <Camera className="w-4 h-4" />
              Camera Feed
            </span>
            <div className="flex gap-2">
              <Button
                onClick={startCamera}
                disabled={isCameraOn}
                size="sm"
                className="flex items-center gap-2"
              >
                <Camera className="w-4 h-4" />
                Start Camera
              </Button>
              <Button
                onClick={stopCamera}
                disabled={!isCameraOn}
                variant="outline"
                size="sm"
                className="flex items-center gap-2"
              >
                Stop Camera
              </Button>
            </div>
          </div>
          <div className="w-full h-32 bg-card rounded-lg overflow-hidden border border-primary/20">
            <video
              ref={videoRef}
              autoPlay
              muted
              className="w-full h-full object-cover"
              style={{ display: isCameraOn ? 'block' : 'none' }}
            />
            {!isCameraOn && (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                Camera Off
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center animate-neon-pulse">
              <MoodIcon className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Current State</p>
              <p className="text-xl font-bold text-foreground">{combinedMood}</p>
            </div>
          </div>
          <Badge className="neon-border bg-primary/20 text-primary">LIVE</Badge>
        </div>

        {/* Displaying FER and VER specifically */}
        <div className="text-sm text-muted-foreground pt-2 border-t border-primary/10">
          <p className="flex items-center gap-2">
            <Camera className="w-4 h-4" />
            Facial Result: <span className="font-bold text-foreground">{emotionData.fer_emotion}</span>
          </p>
          <p className="flex items-center gap-2">
            <Mic className="w-4 h-4" />
            Voice Result: <span className="font-bold text-accent">{emotionData.ver_emotion}</span>
          </p>
        </div>

        {/* Voice Recording Controls */}
        <div className="flex gap-2">
          <Button
            onClick={startRecording}
            disabled={isRecording}
            className="flex items-center gap-2"
          >
            <Mic className="w-4 h-4" />
            Start Voice Recording
          </Button>
          <Button
            onClick={stopRecording}
            disabled={!isRecording}
            variant="outline"
            className="flex items-center gap-2"
          >
            Stop Recording
          </Button>
        </div>

        <div className="space-y-4">
          {/* Engagement */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-foreground/80 flex items-center gap-2">
                <Activity className="w-4 h-4 text-accent" />
                Engagement
              </span>
              <span className="text-sm font-bold text-accent">{emotionData.engagement}%</span>
            </div>
            <div className="w-full h-2 bg-card rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-accent to-primary transition-all duration-500"
                style={{ width: `${emotionData.engagement}%` }}
              />
            </div>
          </div>

          {/* Attention */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-foreground/80 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-secondary" />
                Attention
              </span>
              <span className="text-sm font-bold text-secondary">{emotionData.attention}%</span>
            </div>
            <div className="w-full h-2 bg-card rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-secondary to-primary transition-all duration-500"
                style={{ width: `${emotionData.attention}%` }}
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
