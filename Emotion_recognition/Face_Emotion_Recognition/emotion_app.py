import streamlit as st
import cv2
import numpy as np
from fer.fer import FER
from PIL import Image
# 1. Import component library
import streamlit.components.v1 as components 

# Initialize FER detector
emotion_detector = FER(mtcnn=True)

# 2. Declare the custom component function (replace with your component name/path)
_component_func = components.declare_component(
    "MoodTrackerComponent",
    path="./your_custom_component_frontend/build" # Path to your component build folder
)

# Function to render the component with data
def mood_tracker_display(fer_emotion, ver_emotion="Neutral", engagement=85, attention=92, key=None):
    return _component_func(
        ferEmotion=fer_emotion,
        verEmotion=ver_emotion, # Placeholder for Voice
        engagement=engagement,
        attention=attention,
        key=key,
        default=None, # Define a default return value if needed
    )

st.title("😊 Real-Time Multimodal Emotion Detection")

# Placeholder for the component
mood_tracker_placeholder = st.empty()
stframe = st.empty()

# "Click Me" button
if st.button('Click Me! I\'ll Predict Your Expression'):

    cap = cv2.VideoCapture(0)
    
    # Initialize the component display with default data
    mood_tracker_placeholder.markdown("### Emotion State")
    current_fer_emotion = "Starting..."
    
    # Render the component for the first time
    mood_tracker_display(current_fer_emotion, key="mood_tracker")

    while True:
        ret, frame = cap.read()
        if not ret:
            st.write("Failed to grab frame.")
            break

        frame = cv2.flip(frame, 1)
        result = emotion_detector.detect_emotions(frame)
        dominant_emotion = "Neutral"

        if result:
            r = result[0]
            box = r["box"]
            dominant_emotion = max(r["emotions"], key=r["emotions"].get)

            cv2.rectangle(frame, (box[0], box[1]), (box[0]+box[2], box[1]+box[3]), (255, 0, 0), 2)
            cv2.putText(frame, dominant_emotion, (box[0], box[1]-10), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 0), 2)

        # 3. Update the data being passed to the React component
        # This re-renders the component with the new emotion
        with mood_tracker_placeholder:
             st.markdown("### Emotion State")
             mood_tracker_display(dominant_emotion, key="mood_tracker")
             
        # Display the video frame
        frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        img = Image.fromarray(frame_rgb)
        stframe.image(img)

        # Break if "q" is pressed
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    cap.release()