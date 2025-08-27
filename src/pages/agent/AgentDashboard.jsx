import React, { useEffect, useState } from "react";
import { initSocket, joinUserRoom, initiateCall, onCallAccepted, onIceCandidate, onAnswer } from "../../socket/callSocket";
import { initPeerConnection, getMediaStream, addTracks, createOffer, setRemoteDescription, addIceCandidate, setIceCandidateCallback } from "../../utils/webrtc";
import VideoCallModal from "../../calls/VideoCallModal";
import { useCreateCallMutation } from "../../features/room/roomApi";
import { toast } from "react-toastify";

const AgentDashboard = () => {
  const agentId = "687608347057ea1dfefa7de0"; 
  const customerId = "687dcc0f1f13ff8b860dff47";
  const [callOpen, setCallOpen] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [roomId, setRoomId] = useState(null);
  const [createCall] = useCreateCallMutation();



  useEffect(() => {
    const socket = initSocket();
    joinUserRoom(agentId);

    onCallAccepted(() => console.log("Call accepted by customer"));
    onAnswer(async (answer) => await setRemoteDescription(answer));
    onIceCandidate(async (candidate) => await addIceCandidate(candidate));

   setIceCandidateCallback((candidate) => {
    if (roomId && candidate) {
      socket.emit("ice-candidate", { roomId, candidate });
    }
  });
  return () => {
   socket.disconnect();
  }
  }, [roomId,agentId]);

  const startCall = async () => {
  const { peerConnection, remoteStream: rs } = initPeerConnection();
  setRemoteStream(rs);

  const stream = await getMediaStream();
  setLocalStream(stream);
  addTracks();

  const offer = await createOffer();
  setCallOpen(true);

  // ✅ 1. Save to backend
  try {
   const data= await createCall({
      receiverId: customerId,
    }).unwrap();
    const newRoomId = data?.data?.roomId;
    setRoomId(newRoomId);
     initiateCall({ roomId: newRoomId, fromUserId: agentId, toUserId: customerId, offer });
  toast.success("Call started");
    console.log("📞 Call saved to DB", data);
  } catch (error) {
    console.error("❌ API error while creating call:", error);
  }
};
console.log(roomId);
  return (
    <>
      <button onClick={startCall}>Call Customer</button>
      <VideoCallModal 
      open={callOpen} 
      onEnd={() => setCallOpen(false)} 
      localStream={localStream} 
      remoteStream={remoteStream} 
      callAccepted={onCallAccepted} 
      roomId={roomId}
      />
    </>
  );
};

export default AgentDashboard;
