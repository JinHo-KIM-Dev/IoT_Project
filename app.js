require("dotenv").config();                  // .env 읽기
const express = require("express");          // 웹서버
const http = require("http");                // HTTP 서버
const mqtt = require("mqtt");                // MQTT
const mongoose = require("mongoose");        // MongoDB
const { Server } = require("socket.io");     // 웹 소켓
const DHT11 = require("./models/DHT11");     // 센서 모델
const app = express();

app.use(express.static(__dirname + "/public"));          // public 폴더 공개
app.use(express.json());                                 // JSON 요청 해석
app.use(express.urlencoded({ extended: false }));        // 폼 요청 해석
app.use("/devices", require("./routes/devices"));        // /devices 주소 연결

const client = mqtt.connect(process.env.MQTT_URL);       // 브로커 접속
app.set("mqtt", client);                                 // 라우터와 공유

client.on("connect", () => {
  console.log("mqtt connected");
  client.subscribe("dht11");                             // 센서 토픽 구독
});

client.on("message", async (topic, message) => {
  try {
    const obj = JSON.parse(message.toString());               // 문자열 → 객체
    const saved = await DHT11.create({ tmp: obj.tmp, hum: obj.hum }); // DB 저장 (저장된 문서를 돌려받음)

    const time = saved.created_at.toLocaleString("ko-KR", {   // 저장 시각을 한국 시간으로 변환
      timeZone: "Asia/Seoul",                                 // 서버 PC의 시간대와 상관없이 한국 시간
      hour12: false,                                          // 24시간제
    });
    console.log(`[${time}] insert OK 온도 ${obj.tmp}℃ / 습도 ${obj.hum}%`); // 시각 포함 출력
  } catch (err) {
    console.log(`[${new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false })}] 저장 실패:`, err.message); // 실패 시에도 시각 표시
  }
});

const server = http.createServer(app);
const io = new Server(server);

io.on("connection", (socket) => {
  // 웹이 요청하면 최신 값 1개를 보냄
  socket.on("socket_evt_mqtt", async () => {
    try {
      const last = await DHT11.findOne().sort({ _id: -1 });          // 가장 최근 값
      if (last) socket.emit("socket_evt_mqtt", JSON.stringify(last));
    } catch (err) {
      console.log("조회 실패:", err.message);
    }
  });
  // 웹의 LED 버튼
  socket.on("socket_evt_led", (data) => {
    try {
      client.publish("led", String(JSON.parse(data).led));           // 1 또는 2 발행
    } catch (err) {
      console.log("LED 요청 오류:", err.message);
    }
  });
});

server.listen(3000, () => {
  console.log("server ready");
  mongoose.connect(process.env.MONGODB_URL)                          // DB 접속
    .then(() => console.log("connected to DB!"))
    .catch((err) => console.log("DB 접속 실패:", err.message));
});