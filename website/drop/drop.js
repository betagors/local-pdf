import { ChunkReceiver, formatBytes, parseRoomFromSearch, validateRoomCode } from "./protocol.js";

const SIGNAL_BASE_URL =
  window.LOCALPDF_SIGNAL_URL || "wss://drop-signal.betagors.com/ws";
const RTC_CONFIG = {
  iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }],
};

const statusBadge = document.getElementById("status-badge");
const roomForm = document.getElementById("room-form");
const roomInput = document.getElementById("room-input");
const roomMeta = document.getElementById("room-meta");
const activeRoomCodeEl = document.getElementById("active-room-code");
const leaveRoomBtn = document.getElementById("leave-room-btn");
const waitingPanel = document.getElementById("waiting-panel");
const waitingText = document.getElementById("waiting-text");
const peerList = document.getElementById("peer-list");
const offerPanel = document.getElementById("offer-panel");
const offerFilename = document.getElementById("offer-filename");
const offerSize = document.getElementById("offer-size");
const acceptBtn = document.getElementById("accept-btn");
const declineBtn = document.getElementById("decline-btn");
const progressPanel = document.getElementById("progress-panel");
const progressLabel = document.getElementById("progress-label");
const progressFill = document.getElementById("progress-fill");
const progressBarWrap = document.getElementById("progress-bar-wrap");
const progressStats = document.getElementById("progress-stats");
const donePanel = document.getElementById("done-panel");
const doneMessage = document.getElementById("done-message");
const manualDownloadLink = document.getElementById("manual-download-link");
const errorBanner = document.getElementById("error-banner");

let ws = null;
let myPeerId = null;
let activeRoom = parseRoomFromSearch(window.location.search);
let peers = new Map();
let peerConnections = new Map();
let activeReceiver = null;
let activeChannel = null;
let downloadObjectUrl = null;

function setStatus(text, kind = "connecting") {
  statusBadge.textContent = text;
  statusBadge.className = `status-badge status-${kind}`;
}

function showError(msg) {
  if (!msg) {
    errorBanner.hidden = true;
    errorBanner.textContent = "";
    return;
  }
  errorBanner.textContent = msg;
  errorBanner.hidden = false;
}

function showPanel(panel) {
  waitingPanel.hidden = panel !== "waiting";
  offerPanel.hidden = panel !== "offer";
  progressPanel.hidden = panel !== "progress";
  donePanel.hidden = panel !== "done";
}

function renderPeers() {
  peerList.replaceChildren();
  for (const peer of peers.values()) {
    const li = document.createElement("li");
    li.className = "peer-item";
    const nameSpan = document.createElement("span");
    nameSpan.textContent = peer.name;
    const roleSpan = document.createElement("span");
    roleSpan.textContent = peer.role === "sender" ? "LocalPDF App" : "Browser";
    li.append(nameSpan, roleSpan);
    peerList.appendChild(li);
  }
  waitingText.textContent =
    peers.size === 0
      ? activeRoom
        ? `Joined room ${activeRoom}. Waiting for LocalPDF sender…`
        : "Waiting for LocalPDF app on this Wi-Fi (or enter a 6-char code above)…"
      : "Connected. Ready to receive a PDF.";
}

function cleanupConnections() {
  for (const pc of peerConnections.values()) {
    try {
      pc.close();
    } catch {}
  }
  peerConnections.clear();
  activeReceiver = null;
  activeChannel = null;
}

function browserLabel() {
  const ua = navigator.userAgent;
  if (ua.includes("Firefox")) return "Firefox Browser";
  if (ua.includes("Edg")) return "Edge Browser";
  if (ua.includes("Chrome")) return "Chrome Browser";
  if (ua.includes("Safari")) return "Safari Browser";
  return "Web Browser";
}

function sendSignal(to, payload) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type: "signal", to, payload }));
}

function getOrCreatePeerConnection(remotePeerId) {
  let pc = peerConnections.get(remotePeerId);
  if (pc) return pc;

  pc = new RTCPeerConnection(RTC_CONFIG);
  peerConnections.set(remotePeerId, pc);

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      sendSignal(remotePeerId, { type: "ice-candidate", candidate: event.candidate });
    }
  };

  pc.oniceconnectionstatechange = () => {
    if (pc.iceConnectionState === "failed") {
      showError("Direct P2P connection failed — try connecting both devices to the same Wi-Fi.");
      showPanel("waiting");
    }
  };

  pc.ondatachannel = (event) => {
    attachDataChannel(event.channel);
  };

  return pc;
}

function attachDataChannel(channel) {
  activeChannel = channel;
  channel.binaryType = "arraybuffer";

  channel.onmessage = (event) => {
    if (typeof event.data === "string") {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      handleControlMessage(msg, channel);
      return;
    }

    if (!activeReceiver || !activeReceiver.accepted) return;
    try {
      const received = activeReceiver.pushChunk(event.data);
      const total = activeReceiver.expectedSize || received;
      const pct = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;
      progressFill.style.width = `${pct}%`;
      progressBarWrap.setAttribute("aria-valuenow", String(pct));
      progressStats.textContent = `${formatBytes(received)} / ${formatBytes(total)} (${pct}%)`;
    } catch (err) {
      showError(err.message);
      showPanel("waiting");
    }
  };

  channel.onclose = () => {
    if (activeReceiver && activeReceiver.accepted && progressPanel.hidden === false) {
      showError("Sender disconnected before transfer completed.");
      showPanel("waiting");
    }
  };
}

function handleControlMessage(msg, channel) {
  if (msg.type === "file-offer") {
    showError(null);
    activeReceiver = new ChunkReceiver(msg);
    offerFilename.textContent = activeReceiver.name;
    offerSize.textContent = formatBytes(activeReceiver.expectedSize);
    showPanel("offer");

    acceptBtn.onclick = () => {
      if (!activeReceiver) return;
      activeReceiver.accept();
      progressLabel.textContent = `Receiving ${activeReceiver.name}…`;
      progressFill.style.width = "0%";
      progressStats.textContent = `0 B / ${formatBytes(activeReceiver.expectedSize)}`;
      showPanel("progress");
      channel.send(JSON.stringify({ type: "file-accept", transferId: activeReceiver.transferId }));
    };

    declineBtn.onclick = () => {
      if (!activeReceiver) return;
      channel.send(JSON.stringify({ type: "file-reject", transferId: activeReceiver.transferId }));
      activeReceiver = null;
      showPanel("waiting");
    };
  } else if (msg.type === "file-cancel") {
    activeReceiver = null;
    showError("Sender cancelled the transfer.");
    showPanel("waiting");
  } else if (msg.type === "file-complete") {
    if (!activeReceiver) return;
    try {
      const parts = activeReceiver.complete();
      const blob = new Blob(parts, { type: activeReceiver.mime });
      if (downloadObjectUrl) URL.revokeObjectURL(downloadObjectUrl);
      downloadObjectUrl = URL.createObjectURL(blob);

      const fileName = activeReceiver.name;
      const a = document.createElement("a");
      a.href = downloadObjectUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();

      doneMessage.textContent = `Received ${fileName} (${formatBytes(blob.size)}).`;
      manualDownloadLink.href = downloadObjectUrl;
      manualDownloadLink.download = fileName;
      manualDownloadLink.hidden = false;
      activeReceiver = null;
      showPanel("done");
    } catch (err) {
      showError(err.message);
      showPanel("waiting");
    }
  }
}

async function handleSignal(from, payload) {
  const pc = getOrCreatePeerConnection(from);
  if (payload.type === "offer") {
    await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp: payload.sdp }));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    sendSignal(from, { type: "answer", sdp: answer.sdp });
  } else if (payload.type === "answer") {
    await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: payload.sdp }));
  } else if (payload.type === "ice-candidate" && payload.candidate) {
    await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
  }
}

function connect() {
  if (ws) {
    try {
      ws.close();
    } catch {}
  }
  cleanupConnections();
  peers.clear();
  showError(null);
  showPanel("waiting");
  setStatus("Connecting…", "connecting");

  const url = new URL(SIGNAL_BASE_URL);
  if (activeRoom) {
    url.searchParams.set("room", activeRoom);
    roomMeta.hidden = false;
    activeRoomCodeEl.textContent = activeRoom;
    roomInput.value = activeRoom;
  } else {
    roomMeta.hidden = true;
    roomInput.value = "";
  }
  url.searchParams.set("name", browserLabel());
  url.searchParams.set("role", "receiver");

  ws = new WebSocket(url.toString());

  ws.onopen = () => {
    setStatus(activeRoom ? `Room ${activeRoom}` : "Ready (Same Wi-Fi)", "ready");
    renderPeers();
  };

  ws.onmessage = async (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }

    if (msg.type === "welcome") {
      myPeerId = msg.peerId;
    } else if (msg.type === "peers") {
      peers.clear();
      for (const p of msg.peers || []) {
        if (p.peerId !== myPeerId) peers.set(p.peerId, p);
      }
      renderPeers();
    } else if (msg.type === "peer-joined" && msg.peer) {
      if (msg.peer.peerId !== myPeerId) {
        peers.set(msg.peer.peerId, msg.peer);
        renderPeers();
      }
    } else if (msg.type === "peer-left") {
      peers.delete(msg.peerId);
      const pc = peerConnections.get(msg.peerId);
      if (pc) {
        pc.close();
        peerConnections.delete(msg.peerId);
      }
      renderPeers();
    } else if (msg.type === "signal") {
      try {
        await handleSignal(msg.from, msg.payload);
      } catch (err) {
        showError(`Signaling error: ${err.message}`);
      }
    }
  };

  ws.onerror = () => {
    setStatus("Offline", "error");
    showError("Could not reach the LocalPDF Drop signaling server.");
  };

  ws.onclose = () => {
    setStatus("Disconnected", "error");
  };
}

roomForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const code = validateRoomCode(roomInput.value);
  if (!code) {
    showError("Enter a valid 6-character room code.");
    return;
  }
  activeRoom = code;
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set("room", code);
  window.history.replaceState({}, "", nextUrl);
  connect();
});

leaveRoomBtn.addEventListener("click", () => {
  activeRoom = null;
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.delete("room");
  window.history.replaceState({}, "", nextUrl);
  connect();
});

connect();
