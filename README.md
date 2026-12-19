# MQTT 사물인터넷 통신 프로젝트

WeMos D1(DHT11 온습도 센서, LED)의 데이터를 MQTT로 받아 Node.js 서버가 MongoDB에 저장하고, 웹 화면에서 실시간으로 확인하며 LED를 원격 제어하는 학습용 IoT 프로젝트입니다.

> 인프런 강의 「사물인터넷 통신은 내 손에」 Part 2를 따라 구현했고, 최신 라이브러리 버전(Express 4.16+, Mongoose 6+)에 맞게 일부 코드를 바꿨습니다.

## 주요 기능

- DHT11 센서의 온도·습도를 3초마다 MQTT로 발행
- Node.js 서버가 메시지를 구독해 MongoDB Atlas에 저장 (한국 시간 로그 출력)
- 웹 화면(`MQTT.html`)에서 최신 온습도 확인 (Socket.io)
- LED 원격 제어: 소켓 방식과 REST 방식 두 가지

## 시스템 구성

```mermaid
flowchart LR
    W["WeMos D1<br/>DHT11, LED"] -- "① dht11 발행 (3초마다)" --> B["Mosquitto<br/>:1883"]
    B -- "② dht11 구독" --> N["Node.js<br/>:3000"]
    N -- "③ 저장" --> M[("MongoDB Atlas")]
    N <-- "④ Socket.io / HTTP" --> H["웹 화면<br/>MQTT.html"]
    H -. "⑤ LED 명령" .-> N
    N -- "led 발행 (1=켜기, 2=끄기)" --> B
    B -- "led 구독" --> W
```

### MQTT 토픽

| 토픽 | 방향 | 값 | 설명 |
| --- | --- | --- | --- |
| `dht11` | WeMos → 서버 | JSON `{"tmp":23.8,"hum":37.0}` | 온습도 |
| `led` | 서버 → WeMos | `1` 또는 `2` | 1=켜기, 2=끄기 |

## 사용 기술

| 영역 | 기술 |
| --- | --- |
| 하드웨어 | WeMos D1 R1 (ESP8266), DHT11, LED + 220Ω 저항 |
| 펌웨어 | Arduino IDE, `PubSubClient`, `DHT sensor library for ESPx` |
| 브로커 | Mosquitto 2.x |
| 서버 | Node.js, Express, `mqtt`, `socket.io`, `mongoose`, `dotenv` |
| DB | MongoDB Atlas |
| 화면 | HTML + Socket.io 클라이언트 |

## 폴더 구조

```
.
├─ app.js                 # 서버 시작, MQTT 구독, 소켓 처리
├─ models/
│  └─ DHT11.js            # 센서 데이터 스키마
├─ routes/
│  └─ devices.js          # REST API (LED 제어, 최근 기록)
├─ public/
│  └─ MQTT.html           # 웹 화면
├─ firmware/
│  └─ mqtt_project.ino    # WeMos 코드
├─ .env.example           # 환경 변수 예시
└─ package.json
```

## 배선

| 부품 | 연결 |
| --- | --- |
| DHT11 `+` | 3.3V |
| DHT11 `OUT` | D4 (GPIO2) |
| DHT11 `-` | GND |
| LED (+) | D5 (GPIO14) → 220Ω 저항 경유 |
| LED (-) | GND |

## 시작하기

### 1. 준비물

- 같은 WiFi(2.4GHz, 스마트폰 핫스팟 가능)에 연결된 PC와 WeMos
- Node.js 18 이상, MongoDB Atlas 계정, Arduino IDE

### 2. MQTT 브로커 설치 (Linux)

```bash
sudo apt update
sudo apt install -y mosquitto mosquitto-clients
sudo systemctl enable --now mosquitto

# 외부(WeMos) 접속 허용: 실습용 내부망에서만 사용
printf 'listener 1883\nallow_anonymous true\n' | sudo tee /etc/mosquitto/conf.d/iot.conf
sudo systemctl restart mosquitto
sudo ss -ltnp | grep 1883     # 0.0.0.0:1883 이어야 외부 접속 가능
```

방화벽(ufw)을 쓰면 `sudo ufw allow 1883/tcp`, `sudo ufw allow 3000/tcp`도 필요합니다.

### 3. 서버 설치와 실행

```bash
npm install
cp .env.example .env     # 아래 값을 본인 환경에 맞게 수정
node app.js
```

`.env.example`

```ini
# 서버와 같은 PC의 Mosquitto
MQTT_URL=mqtt://localhost
# Atlas에서 복사한 접속 주소 (비밀번호는 본인 값으로)
MONGODB_URL=mongodb+srv://<사용자>:<비밀번호>@<클러스터주소>/test?retryWrites=true&w=majority
```

정상 실행 시 터미널에 다음이 표시됩니다.

```
server ready
mqtt connected
connected to DB!
[2026. 12. 19. 12:00:00] insert OK 온도 23.8℃ / 습도 37%
```

### 4. WeMos 펌웨어 업로드

1. Arduino IDE 환경설정의 추가 보드 URL에 `https://arduino.esp8266.com/stable/package_esp8266com_index.json`을 추가하고, 보드 매니저에서 `esp8266`을 설치합니다.
2. 라이브러리 관리자에서 `PubSubClient`와 `DHT sensor library for ESPx`(beegee_tokyo)를 설치합니다. Adafruit의 `DHT sensor library`는 다른 라이브러리이므로 사용하지 않습니다.
3. 보드는 `WeMos D1 R1`, 포트는 `/dev/ttyUSB0` 등을 선택합니다.
4. `firmware/mqtt_project.ino`의 아래 값을 본인 환경에 맞게 수정한 뒤 업로드합니다.

| 변수 | 설명 |
| --- | --- |
| `ssid`, `password` | WiFi 이름과 비밀번호 (저장소에 올리지 않기) |
| `mqtt_server` | Mosquitto가 있는 PC의 IP (`hostname -I`로 확인) |
| `clientName` | 다른 기기와 겹치지 않는 이름 |

### 5. 웹 화면 열기

브라우저에서 `http://localhost:3000/MQTT.html`을 엽니다.

## 통신 테스트 방법

문제가 생기면 앞 구간부터 순서대로 확인합니다.

| 순서 | 구간 | 확인 명령 | 성공 신호 |
| --- | --- | --- | --- |
| 1 | 브로커 | `mosquitto_sub -h localhost -t test -v` / `mosquitto_pub -h localhost -t test -m hi` | `test hi` 표시 |
| 2 | WeMos → 브로커 | `mosquitto_sub -h localhost -t dht11 -v` | 3초마다 JSON |
| 3 | 브로커 → 서버 | `node app.js` | `mqtt connected` |
| 4 | 서버 → DB | 서버 로그 | `insert OK`, Atlas에 문서 증가 |
| 5 | 서버 → 웹 | 브라우저 | 온습도 값 갱신 |
| 6 | 웹 → LED | `mosquitto_sub -h localhost -t led -v` | `led 1` / `led 2`, LED 반응 |

센서 없이 서버만 시험하려면 가짜 값을 발행합니다.

```bash
mosquitto_pub -h localhost -t dht11 -m '{"tmp":24,"hum":47}'
```

## 자주 막히는 곳

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| `failed, rc=-2` (WeMos 시리얼) | PC IP 오류, 다른 WiFi, 브로커 외부 접속 미허용, 방화벽 | `hostname -I`로 IP 확인, 2단계 설정 확인 |
| `DHTesp.h: No such file` | 다른 DHT 라이브러리를 설치함 | `DHT sensor library for ESPx` 설치 |
| `DHT11 읽기 실패` | 배선, 핀 번호, 센서 불량 | 3핀 모듈의 `+`/`OUT`/`-` 순서 확인 |
| `Cannot find module app.js` | 폴더 위치 오류 | `ls`로 위치 확인 후 `cd` |
| `Cannot GET /MQTT.html` | 파일이 `public` 밖 | `mv MQTT.html public/` |
| 웹에 값이 안 뜸 | DB 저장 실패 (웹은 DB의 최신 값을 읽음) | 서버 로그의 `저장 실패`, Atlas Network Access IP 확인 |
| `hostname -i`가 `127.0.1.1` | 내부용 주소 | 대문자 `hostname -I` 사용 |

## 보안 주의

학습·실습용 구성입니다. 외부에 공개하기 전에 아래를 먼저 적용하세요.

- Mosquitto의 `allow_anonymous true`를 끄고 아이디/비밀번호 인증 설정
- `.env`, WiFi 비밀번호, DB 비밀번호를 저장소에 올리지 않기 (`.gitignore`에 `.env` 추가)
- `/devices/led` 등 API에 인증 추가
- 오래된 센서 데이터 자동 삭제 (MongoDB TTL 인덱스)

## 참고

- MongoDB 컬렉션 이름은 Mongoose 기본 규칙에 따라 `dht11s`로 만들어집니다. `dht11`로 고정하려면 모델 마지막 줄을 `mongoose.model("DHT11", DHT11Schema, "dht11")`로 바꿉니다.
- 안드로이드 앱(Volley)과 Java(Paho) 클라이언트는 이 저장소 범위에 포함하지 않았습니다.

## 라이선스

학습용 프로젝트입니다. 저장소에 공개할 때 원하는 라이선스(예: MIT)를 추가하세요.