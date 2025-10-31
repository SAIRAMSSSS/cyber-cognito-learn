import cv2
import numpy as np
import base64
from PIL import Image
import io
from flask import Flask, request, jsonify

app = Flask(__name__)

# Initialize FER detector (try to import)
fer_available = False
try:
    from fer.fer import FER
    emotion_detector = FER(mtcnn=True)
    fer_available = True
    print("FER initialized successfully")
except Exception as e:
    print(f"FER not available: {e}")
    fer_available = False

# Global variables for latest emotions
latest_fer_emotion = "neutral"
latest_ver_emotion = "neutral"

# Try to initialize SenseVoice (optional)
sensevoice_available = False
try:
    import sys
    sys.path.append('../Emotion_recognition/SenseVoice')
    from model import SenseVoiceSmall
    import torchaudio
    model_dir = "iic/SenseVoiceSmall"
    sensevoice_model, kwargs = SenseVoiceSmall.from_pretrained(model=model_dir, device="cpu")
    sensevoice_model.eval()
    sensevoice_available = True
    print("SenseVoice initialized successfully")
except Exception as e:
    print(f"SenseVoice not available: {e}")
    sensevoice_available = False

def extract_emotion_from_text(text: str) -> str:
    # Extract emotion from SenseVoice output
    if "<|HAPPY|>" in text:
        return "happy"
    elif "<|SAD|>" in text:
        return "sad"
    elif "<|ANGRY|>" in text:
        return "angry"
    elif "<|FEARFUL|>" in text:
        return "fear"
    elif "<|DISGUSTED|>" in text:
        return "disgust"
    elif "<|SURPRISED|>" in text:
        return "surprise"
    else:
        return "neutral"

@app.route("/emotions", methods=["GET"])
def get_emotions():
    return jsonify({
        "fer_emotion": latest_fer_emotion,
        "ver_emotion": latest_ver_emotion,
        "engagement": 75,  # Placeholder
        "attention": 80   # Placeholder
    })

@app.route("/process_frame", methods=["POST"])
def process_frame():
    global latest_fer_emotion
    if not fer_available:
        return jsonify({"emotion": "neutral"})

    try:
        image_data = request.form.get('image_data')
        if not image_data:
            return jsonify({"emotion": "neutral"})

        # Decode base64 image
        image_data = image_data.split(',')[1]  # Remove data:image/jpeg;base64, prefix
        image_bytes = base64.b64decode(image_data)
        image = Image.open(io.BytesIO(image_bytes))

        # Convert to numpy array
        frame = np.array(image)

        # Convert RGB to BGR for OpenCV
        frame = cv2.cvtColor(frame, cv2.COLOR_RGB2BGR)

        # Detect emotions
        result = emotion_detector.detect_emotions(frame)
        if result:
            emotions = result[0]["emotions"]
            dominant_emotion = max(emotions, key=emotions.get)
            latest_fer_emotion = dominant_emotion
        else:
            latest_fer_emotion = "neutral"

        return jsonify({"emotion": latest_fer_emotion})
    except Exception as e:
        print(f"Error processing frame: {e}")
        return jsonify({"emotion": "neutral"})

@app.route("/voice_emotion", methods=["POST"])
def process_voice():
    global latest_ver_emotion
    if not sensevoice_available:
        return jsonify({"emotion": "neutral", "text": "Voice recognition not available"})

    try:
        file = request.files.get('file')
        if not file:
            return jsonify({"emotion": "neutral", "text": ""})

        # Save uploaded file temporarily
        with open("temp_audio.wav", "wb") as f:
            f.write(file.read())

        # Load audio
        data_or_path_or_list, audio_fs = torchaudio.load("temp_audio.wav")
        data_or_path_or_list = data_or_path_or_list.mean(0)

        # Inference
        res = sensevoice_model.inference(
            data_in=[data_or_path_or_list],
            language="auto",
            use_itn=False,
            ban_emo_unk=False,
            key=["audio"],
            fs=audio_fs,
            **kwargs,
        )

        if res and res[0]:
            text = res[0][0]["text"]
            latest_ver_emotion = extract_emotion_from_text(text)
            return jsonify({"emotion": latest_ver_emotion, "text": text})
        else:
            return jsonify({"emotion": "neutral", "text": ""})
    except Exception as e:
        print(f"Error processing voice: {e}")
        return jsonify({"emotion": "neutral", "text": ""})

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)
