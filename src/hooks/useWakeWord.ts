import { useState, useEffect, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export const useWakeWord = (wakeWord: string = 'joker', onWakeDetected: () => void) => {
  const [isListening, setIsListening] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const recognitionRef = useRef<any>(null);
  const { toast } = useToast();

  useEffect(() => {
    // Check if browser supports speech recognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      toast({
        title: "Speech Recognition Not Supported",
        description: "Your browser doesn't support wake word detection",
        variant: "destructive"
      });
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      const current = event.resultIndex;
      const transcript = event.results[current][0].transcript.toLowerCase().trim();
      
      if (transcript.includes(wakeWord.toLowerCase())) {
        console.log('Wake word detected:', wakeWord);
        toast({
          title: "Wake Word Detected",
          description: `"${wakeWord}" detected! Starting AI assistant...`,
        });
        onWakeDetected();
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'no-speech' || event.error === 'audio-capture') {
        // Add 500ms delay before restarting
        setTimeout(() => {
          if (isActive) {
            recognition.start();
          }
        }, 500);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      // Add 500ms delay before restarting
      setTimeout(() => {
        if (isActive) {
          recognition.start();
        }
      }, 500);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [wakeWord, isActive, toast, onWakeDetected]);

  const startListening = () => {
    if (recognitionRef.current && !isActive) {
      setIsActive(true);
      recognitionRef.current.start();
      toast({
        title: "Wake Word Detection Active",
        description: `Say "${wakeWord}" to activate the AI assistant`,
      });
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      setIsActive(false);
      recognitionRef.current.stop();
      setIsListening(false);
      toast({
        title: "Wake Word Detection Stopped",
        description: "Voice activation has been disabled",
      });
    }
  };

  return {
    isListening,
    isActive,
    startListening,
    stopListening,
  };
};
