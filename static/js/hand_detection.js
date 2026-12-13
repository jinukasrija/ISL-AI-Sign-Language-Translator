import {
    FilesetResolver,
    HandLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

const video = document.getElementById("webcam");
const canvas = document.getElementById("output_canvas");
const ctx = canvas.getContext("2d");

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");

const statusText = document.getElementById("status");
const gestureResult = document.getElementById("gestureResult");

let handLandmarker = null;
let cameraStream = null;
let animationId = null;
let lastVideoTime = -1;

const connections = [
    [0,1],[1,2],[2,3],[3,4],
    [0,5],[5,6],[6,7],[7,8],
    [5,9],[9,10],[10,11],[11,12],
    [9,13],[13,14],[14,15],[15,16],
    [13,17],[17,18],[18,19],[19,20],
    [0,17]
];

async function initializeHandDetection() {

    statusText.innerText = "Loading AI model...";

    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );

    handLandmarker = await HandLandmarker.createFromOptions(
        vision,
        {
            baseOptions: {
                modelAssetPath:
                    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
                delegate: "CPU"
            },
            runningMode: "VIDEO",
            numHands: 2
        }
    );

    console.log("AI Model Ready!");
}

async function startCamera() {

    try {

        statusText.innerText = "Starting camera...";

        if (!handLandmarker) {
            await initializeHandDetection();
        }

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: 640,
                height: 480,
                facingMode: "user"
            },
            audio: false
        });

        video.srcObject = cameraStream;

        await video.play();

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        lastVideoTime = -1;

        statusText.innerText = "Camera started!";

        detectHands();

    } catch (error) {

        console.error(error);
        statusText.innerText = "Error: " + error.message;

    }
}

function detectHands() {

    if (!handLandmarker || video.readyState < 2) {
        animationId = requestAnimationFrame(detectHands);
        return;
    }

    if (video.currentTime !== lastVideoTime) {

        lastVideoTime = video.currentTime;

        const results = handLandmarker.detectForVideo(
            video,
            performance.now()
        );

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const hands = results.landmarks || [];

        console.log("Detected hands:", hands.length);

        gestureResult.innerText =
            hands.length + " Hand(s) Detected";

       for (const landmarks of hands) {
    drawHand(landmarks);

    const gesture = recognizeGesture(landmarks);

    gestureResult.innerText = gesture;

    document.getElementById("translatedText").innerText = gesture;
}

    }

    animationId = requestAnimationFrame(detectHands);
}

function drawHand(landmarks) {

    console.log("Drawing hand:", landmarks.length);

    ctx.lineWidth = 4;
    ctx.strokeStyle = "#00e5ff";

    for (const [start, end] of connections) {

        ctx.beginPath();

        ctx.moveTo(
            landmarks[start].x * canvas.width,
            landmarks[start].y * canvas.height
        );

        ctx.lineTo(
            landmarks[end].x * canvas.width,
            landmarks[end].y * canvas.height
        );

        ctx.stroke();
    }

    ctx.fillStyle = "#00ff88";

    for (const point of landmarks) {

        ctx.beginPath();

        ctx.arc(
            point.x * canvas.width,
            point.y * canvas.height,
            6,
            0,
            Math.PI * 2
        );

        ctx.fill();
    }
}

function recognizeGesture(landmarks) {

    const fingers = [
        landmarks[8].y < landmarks[6].y,
        landmarks[12].y < landmarks[10].y,
        landmarks[16].y < landmarks[14].y,
        landmarks[20].y < landmarks[18].y
    ];

    const count = fingers.filter(Boolean).length;

    if (count === 0) return "FIST";
    if (count === 1) return "ONE";
    if (count === 2) return "TWO";
    if (count === 3) return "THREE";
    if (count === 4) return "FOUR";

    return "UNKNOWN";
}

function stopCamera() {

    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    cancelAnimationFrame(animationId);

    video.srcObject = null;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    gestureResult.innerText = "Camera stopped";
    statusText.innerText = "Camera is currently stopped.";
}

let sentenceWords = [];

const addGestureBtn = document.getElementById("addGestureBtn");
const clearSentenceBtn = document.getElementById("clearSentenceBtn");
const sentenceText = document.getElementById("sentenceText");

addGestureBtn.addEventListener("click", function () {

    const gesture = gestureResult.innerText;

    if (!["ONE", "TWO", "THREE", "FOUR", "FIST", "OPEN PALM"].includes(gesture)) {
        alert("Please show a hand gesture first!");
        return;
    }

    sentenceWords.push(gesture);

sentenceText.innerText = sentenceWords.join(" ");

translationHistory.push(gesture);

historyList.innerHTML = "";

translationHistory.forEach((item, index) => {

    const li = document.createElement("li");

    li.innerText = (index + 1) + ". " + item;

    historyList.appendChild(li);

});
});

clearSentenceBtn.addEventListener("click", function () {

    sentenceWords = [];

    sentenceText.innerText = "Your sentence will appear here.";

});

let translationHistory = JSON.parse(
    localStorage.getItem("translationHistory")
) || [];

const historyList = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

clearHistoryBtn.addEventListener("click", function () {

    translationHistory = [];

    localStorage.removeItem("translationHistory");

    displayHistory();

});

function displayHistory() {

    historyList.innerHTML = "";

    if (translationHistory.length === 0) {
        historyList.innerHTML = "<li>No translation history yet.</li>";
        return;
    }

    translationHistory.forEach((item, index) => {

        const li = document.createElement("li");

        li.innerText = (index + 1) + ". " + item;

        historyList.appendChild(li);

    });
}

displayHistory();

const speakBtn = document.getElementById("speakBtn");

speakBtn.addEventListener("click", function () {

    const text = sentenceText.innerText;

    if (!sentenceWords.length) {
        alert("Please add some gestures first!");
        return;
    }

    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = "en-IN";
    speech.rate = 0.9;
    speech.pitch = 1;

    window.speechSynthesis.cancel();

    window.speechSynthesis.speak(speech);

});

startBtn.addEventListener("click", () => {
    console.log("START BUTTON CLICKED!");
    statusText.innerText = "Button is working!";
    startCamera();
});

stopBtn.addEventListener("click", stopCamera);
