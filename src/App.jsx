import React, { useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import * as tf from "@tensorflow/tfjs";

const App = () => {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const recognitionRef = useRef(null);

  const [model, setModel] = useState(null);
  const [listening, setListening] = useState(true);
  const [canDetect, setCanDetect] = useState(false);
  const [summary, setSummary] = useState("");

  useEffect(() => {
    const loadModel = async () => {
      const loadedModel = await cocoSsd.load();
      setModel(loadedModel);
    };
    loadModel();
  }, []);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("Speech Recognition not supported.");

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      const transcript = event.results[event.results.length - 1][0].transcript.trim().toLowerCase();
      console.log("Heard:", transcript);
      if (transcript.includes("stop")) {
        setListening(false);
        speechSynthesis.cancel();
        speak("Object detection stopped.");
      } else if (transcript.includes("start")) {
        setListening(true);
        speak("Object detection started.");
      } else if (transcript.includes("what is this") && listening) {
        setCanDetect(true);
      }
    };

    recognition.onerror = (err) => console.error("Speech error:", err);
    recognition.start();
    recognitionRef.current = recognition;

    return () => recognition.stop();
  }, [listening]);

  useEffect(() => {
    if (canDetect && model && webcamRef.current.video.readyState === 4) {
      detectObjects();
      setCanDetect(false);
    }
  }, [canDetect, model]);

  const detectObjects = async () => {
    const video = webcamRef.current.video;
    const predictions = await model.detect(video);

    const minWidth = video.videoWidth * 0.2;
    const minHeight = video.videoHeight * 0.2;

    const nearbyPredictions = predictions.filter((p) => p.bbox[2] > minWidth && p.bbox[3] > minHeight);
    drawBoxes(nearbyPredictions);

    if (nearbyPredictions.length > 0) {
      const objectName = nearbyPredictions[0].class;
      speak(`It looks like a ${objectName}`);
      fetchWikipedia(objectName);
    } else {
      speak("No object nearby.");
    }
  };

  const drawBoxes = (predictions) => {
    const ctx = canvasRef.current.getContext("2d");
    const video = webcamRef.current.video;
    canvasRef.current.width = video.videoWidth;
    canvasRef.current.height = video.videoHeight;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    predictions.forEach((prediction) => {
      const [x, y, width, height] = prediction.bbox;
      ctx.strokeStyle = "#00FF00";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, width, height);
      ctx.font = "16px Arial";
      ctx.fillStyle = "#00FF00";
      ctx.fillText(prediction.class, x, y > 10 ? y - 5 : y + 15);
    });
  };

  const speak = (text) => {
    const synth = window.speechSynthesis;
    if (synth.speaking) synth.cancel();
    if (!listening) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1;
    synth.speak(utter);
  };

  const fetchWikipedia = async (term) => {
    try {
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(term)}`);
      const data = await res.json();
      const info = data.extract || "No summary found.";
      setSummary(info);
      if (listening) speak(info);
    } catch (e) {
      console.error(e);
      setSummary("Unable to fetch information.");
    }
  };

  return (
    <div style={styles.container}>
      <h1>🧠 Voice-Controlled Object Detector</h1>
      <p>Say "start", "stop", or "what is this"</p>
      <div style={{ position: "relative" }}>
        <Webcam
          ref={webcamRef}
          style={styles.webcam}
          muted
          audio={false}
          screenshotFormat="image/jpeg"
        />
        <canvas ref={canvasRef} style={styles.canvas} />
      </div>
      <p><strong>🎙️ Listening:</strong> {listening ? "✅ ON" : "⛔ OFF"}</p>
      <div>
        <button onClick={() => { setListening(true); speak("Object detection started."); }}>Start</button>
        <button onClick={() => { setListening(false); speechSynthesis.cancel(); }}>Stop</button>
        <button onClick={() => { if (listening) setCanDetect(true); }}>What is this</button>
      </div>
      <div style={styles.infoBox}>
        <h3>📖 Info</h3>
        <p style={{ textAlign: "justify" }}>{summary}</p>
      </div>
    </div>
  );
};

const styles = {
  container: {
    fontFamily: "Arial",
    textAlign: "center",
    padding: "20px",
    backgroundColor: "#eef",
    minHeight: "100vh",
  },
  webcam: {
    width: 640,
    height: 480,
    borderRadius: "8px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
  },
  canvas: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  infoBox: {
    marginTop: 20,
    backgroundColor: "#fff",
    padding: 20,
    maxWidth: 600,
    margin: "20px auto",
    borderRadius: "10px",
    boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
  },
};

export default App;