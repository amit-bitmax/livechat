// src/utils/webrtc.js
let localStream = null;
let remoteStream = null;
let peerConnection = null;
let iceCandidateCallback = null;
let remoteStreamCallback = null;
const servers = {
   iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
 };


 export const setRemoteStreamCallback = (cb) => {
  remoteStreamCallback = cb;
};

 // Initialize PeerConnection
export const initPeerConnection =async () => {
  peerConnection = new RTCPeerConnection(servers);

  const stream = await getMediaStream();
   // Add local stream to peer connection
  peerConnection.addStream(localStream);
  // remoteStream = new MediaStream();

  peerConnection.ontrack = (event) => {
    event.streams[0].getTracks().forEach((track) => {
      remoteStream.addTrack(track);
    });
    // ✅ Notify React that remoteStream got updated
  if (remoteStreamCallback) {
    remoteStreamCallback(remoteStream);
  }
  };

    // Handle ICE candidates
  peerConnection.onicecandidate = (event) => {
    if (event.candidate && iceCandidateCallback) {
      iceCandidateCallback(event.candidate);
    }
  };

  // return { peerConnection, remoteStream };
};

export const getMediaStream = async () => {
  // localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  // return localStream;
    try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    return localStream;
  } catch (err) {
    console.error("Failed to get media stream:", err);
    throw err;
  }
};

export const addTracks = () => {
  if (!localStream || !peerConnection) return;
  localStream.getTracks().forEach((track) => {
    peerConnection.addTrack(track, localStream);
  });
};

export const createOffer = async () => {
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);
  return offer;
};

export const createAnswer = async () => {
  const answer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answer);
  return answer;
};

// export const setRemoteDescription = async (desc) => {
//   if (!desc?.answer) {
//     console.error("❌ Remote description is null/undefined");
//     return;
//   }
//   console.log("✅ Setting remote description:", desc?.answer);

//   await peerConnection.setRemoteDescription(desc?.answer);
// };

export const setRemoteDescription = async (desc) => {
  // Accept either the raw {sdp, type} or a wrapped { answer: {sdp, type} }
  const sdpObj = desc?.type ? desc : desc?.answer;

  if (!sdpObj?.type || !sdpObj?.sdp) {
    console.error("❌ Bad remote description shape:", desc);
    return;
  }

  await peerConnection.setRemoteDescription(desc);
};


export const addIceCandidate = async (candidate) => {
  // await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  if(candidate){
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  }

};

export const setIceCandidateCallback = (callback) => {
  iceCandidateCallback = callback;
};
export const closeConnection = () => {
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }
  if (localStream) {
    localStream.getTracks().forEach((t) => t.stop());
    localStream = null;
  }

  if (remoteStream) {
    remoteStream.getTracks().forEach((t) => remoteStream.removeTrack(t));
    remoteStream = null;
  }
};
export const monitorInboundStats = (pc) => {
  setInterval(async () => {
    const stats = await pc.getStats();
    stats.forEach(report => {
      if (report.type === "inbound-rtp" && report.kind === "video") {
        console.log("📊 Video inbound:", {
          packets: report.packetsReceived,
          bytes: report.bytesReceived,
          framesDecoded: report.framesDecoded,
          width: report.frameWidth,
          height: report.frameHeight,
        });
      }
      if (report.type === "inbound-rtp" && report.kind === "audio") {
        console.log("🎤 Audio inbound:", {
          packets: report.packetsReceived,
          bytes: report.bytesReceived,
          audioLevel: report.audioLevel,
        });
      }
    });
  }, 3000);
};
