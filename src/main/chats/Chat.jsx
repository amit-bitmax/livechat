import { useRef, useState, useMemo, useEffect } from "react";
import {
  Box, Tabs, Tab, List, ListItem, ListItemText, Card,
  Grid, Avatar, OutlinedInput, InputAdornment, Typography,
  styled, Badge, Stack, IconButton, TextField, CircularProgress
} from "@mui/material";
import { Search, Send, Videocam, CallEnd, HorizontalRule, Call} from "@mui/icons-material";
import CloseIcon from '@mui/icons-material/Close';
import { useGetAllCustomerQuery } from "../../features/customer/customerApi";
import { useGetConversationQuery, useSendMessageMutation, useReplyToPetitionMutation } from "../../features/chat/chatApi";
import { toast } from "react-toastify";
import { jwtDecode } from "jwt-decode";
import {
  useCreateCallMutation,
  useUpdateCallStatusMutation,
  useGetCallHistoryQuery
} from "../../features/room/roomApi";
import Profile from "../../pages/profile/Profile";
import ChatSkeleton from "../../components/reusable/SkeltonCard";
import VideoCallModal from "../../calls/VideoCallModal";
import renderTime from "../../utils/renderTime";
import ChatReply from "../../components/common/public/ChatReply";
import chatSocket from "../../socket/chatSocket";
import { initSocket, joinUserRoom, initiateCall, onCallAccepted, onIceCandidate, onAnswer } from "../../socket/callSocket";
import { initPeerConnection, getMediaStream, addTracks, createOffer, setRemoteDescription, addIceCandidate, setIceCandidateCallback } from "../../utils/webrtc";
const IMG_BASE_URL = "https://chatcrmapi.onrender.com/uploads/profile";

const StyledBadge = styled(Badge)(({ theme }) => ({
  "& .MuiBadge-badge": {
    backgroundColor: "#44b700",
    color: "#44b700",
    boxShadow: `0 0 0 1px ${theme.palette.primary.light}`,
    "&::after": {
      position: "absolute",
      top: 0,
      left: 0,
      width: "100%",
      height: "100%",
      borderRadius: "50%",
      animation: "ripple 1.2s infinite ease-in-out",
      border: "1px solid currentColor",
      content: '""'
    }
  },
  "@keyframes ripple": {
    "0%": { transform: "scale(.8)", opacity: 1 },
    "100%": { transform: "scale(2.4)", opacity: 0 }
  }
}));


const Chat = ({ currentUserId }) => {
    // const agentId = "687608347057ea1dfefa7de0"; 
    console.log(currentUserId)
  const customerId = "687dcc0f1f13ff8b860dff47";
  const [tab, setTab] = useState(0);
  const [selectedUser, setSelectedUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [text, setText] = useState("");
  const [isCallOpen, setIsCallOpen] = useState(false);
  const[roomId, setRoomId]= useState(null);
  const token = localStorage.getItem("token");
  const decoded = token ? jwtDecode(token) : null;
  const agentId = decoded?.id;

  const { data: callsData, isLoading: loadingCalls } = useGetCallHistoryQuery();
  const calls = callsData?.data || [];

  const { data: customerData } = useGetAllCustomerQuery();
  const { data: selectedMsgReplyData} = useReplyToPetitionMutation();
  const customers = customerData?.data || [];

  const [sendMessage] = useSendMessageMutation();
  const [createCall] = useCreateCallMutation();
  const [updateCallStatus] = useUpdateCallStatusMutation();

  const filteredCustomers = useMemo(() => {
    return customers.filter(
      (user) =>
        (tab === 0 || user?.is_active) &&
        (user?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          user?.email?.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [customers, tab, searchQuery]);

  const otherUserId = selectedUser?._id;
const [liveMessages, setLiveMessages] = useState([]); // only live updates
  const { data:messagesData, isLoading: loadingMessages } = useGetConversationQuery(
    selectedUser?._id,
    { skip: !selectedUser }
  );
  //  const roomId = [currentUserId, otherUserId].sort().join("_");
const handleSend = async () => {
  if (!text.trim() || !otherUserId) return;

  const roomId = [currentUserId, otherUserId].sort().join("_");
  const newMessage = {
    from: currentUserId,
    to: otherUserId,
    message: text.trim(),
    createdAt: new Date().toISOString(),
  };

  // Emit to room
  chatSocket.emit("sendMessage", { roomId, message: newMessage });

  // Optimistic UI update
  setLiveMessages((prev) => [...prev, newMessage]);
  setText("");

  try {
    await sendMessage({ to: otherUserId, message: newMessage.message }).unwrap();
  } catch (err) {
    toast.error(err?.data?.message || "Send failed");
  }
};

const handleReply = async () => {
  if (!text.trim() || !otherUserId) return;
  const newMessage = {
    from: currentUserId,
    to: otherUserId,
    message: text.trim(),
    createdAt: new Date().toISOString(),
  };

  // Optimistic UI update

  try {
    await sendMessage({ to: otherUserId, message: newMessage.message }).unwrap();
  } catch (err) {
    toast.error(err?.data?.message || "Send failed");
  }
};
useEffect(() => {
   const socket = initSocket();
      joinUserRoom(agentId);
  
      onCallAccepted(() => console.log("Call accepted by customer"));
      onAnswer(async (answer) => await setRemoteDescription(answer));
      onIceCandidate(async (candidate) => await addIceCandidate(candidate));
  
      setIceCandidateCallback((candidate) => {
        socket.emit("ice-candidate", { roomId, candidate });
      });
}, []);

const startCall = async () => {
  const { peerConnection, remoteStream: rs } = initPeerConnection();
  setRemoteStream(rs);

  const stream = await getMediaStream();
  setLocalStream(stream);
  addTracks();

  const offer = await createOffer();
  setIsCallOpen(true);


  // ✅ 1. Save to backend
  try {
   const data= await createCall({
      receiverId: customerId,
    }).unwrap();
    setRoomId(data?.data?.roomId);
    console.log("📞 Call saved to DB", data);
  } catch (error) {
    console.error("❌ API error while creating call:", error);
  }

  // ✅ 2. Trigger signaling via socket
  initiateCall({ roomId, fromUserId: agentId, toUserId: customerId, offer });
  toast.success("Call started");
};
  
console.log("Room ID:", roomId);

// join room + listen for new messages
useEffect(() => {
  if (!otherUserId || !currentUserId) return;

  chatSocket.emit("joinRoom", roomId);

  // chatSocket.on("receiveMessage", (msg) => {
  //   setLiveMessages((prev) => [...prev, msg]);
  // });

  // return () => {
  //   chatSocket.off("receiveMessage");
  // };
}, [roomId, otherUserId, currentUserId]);

// combine API history + live messages
const combinedMessages = useMemo(() => {
  const history = messagesData?.data?.flatMap(item => item.messages || []) || [];
  return [...history, ...liveMessages].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );
}, [messagesData, liveMessages]);

  // const startVideoCall = async () => {
  //   if (!selectedUser) return toast.error("Select a user first");
  //   try {
  //     const newRoomId = `room-${agentId}-${selectedUser._id}`;
  //     await createCall({
  //       roomId: newRoomId,
  //       callerId: agentId,
  //       receiverId: selectedUser._id
  //     }).unwrap();
  //     setIsCallOpen(true);
  //   } catch (err) {
  //     toast.error(err?.data?.message || "Failed to start call");
  //   }
  // };
  const endCall = async (id) => {
    try {
      await updateCallStatus({ roomId: id, status: "ended" }).unwrap();
      toast.info("Call ended");
    } catch (err) {
      toast.error(err?.data?.message || "Failed to end call");
    }
  };

  const ChatMessage = ({ msg, selectedUser }) => {
    const isFrom = msg?.from === selectedUser?._id;
    const isTo = msg?.to === selectedUser?._id;
    return (
      <Box mb={1} display="flex" justifyContent={isFrom ? "flex-start" : "flex-end"}>
        <Stack direction="row" sx={{ flexDirection: isFrom ? "row" : "row-reverse" }}>
          <Box>
            <Box
              sx={{
                mt: 0.2,
                backgroundColor: isFrom ? "#d9efc1ff" : "#cbe2ddff",
                p: 1,
                px: 2,
                borderRadius: 2,
                maxWidth: 300
              }}
            >
            <Stack direction={'row'} spacing={2} alignItems={'center'}>
              <Typography variant="body1">{msg?.message}</Typography>
                <IconButton sx={{height:'20px',width:'20px'}} size="small"><ChatReply onChange={handleReply} petitionId={msg?.petitionId}/></IconButton>
            </Stack>
            </Box>
            <Typography variant="body2" sx={{ fontSize: "10px", mt: 1, ml: 1 }}>
              {renderTime(msg?.createdAt)}
            </Typography>
          </Box>
        </Stack>
      </Box>
    );
  };


  return (
    <>
      <Grid container spacing={1}>
        {/* Left Panel */}
        <Grid size={{ xs: 12, lg: 3 }}>
          <Card sx={{ p: 2 }}>
            <OutlinedInput
              startAdornment={
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              }
              fullWidth
              size="small"
              placeholder="Search..."
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Tabs
              value={tab}
              onChange={(e, val) => setTab(val)}
              sx={{ mb: 1, display: "flex", justifyContent: "space-between" }}
            >
              <Tab sx={{ mt: 1, minWidth: 75 }} label="Messages" />
              <Tab sx={{ mt: 1, minWidth: 75 }} label="Active" />
              <Tab sx={{ mt: 1, minWidth: 75 }} label="Calls" />
            </Tabs>
            <Box sx={{ height: { xs: '100vh', lg: "70vh" },scrollbarWidth:'none', "&::-webkit-scrollbar":{display:'none'}, overflowY: "auto",}}>
              {tab === 2 ? (
                loadingCalls ? (
                  <CircularProgress />
                ) : calls.length > 0 ? (
                  <List>
                    {calls?.map((call) => (
                      <ListItem key={call._id} divider>
                        <Avatar>
                          {call.participants[0]?.userId?.name?.charAt(0)}
                        </Avatar>
                        <ListItemText
                          primary={`${call.roomId}`}
                          secondary={`Status: ${call.status} | Duration: ${call.duration || 0}s`}
                        />
                        {call.status !== "ended" && (
                          <IconButton size="small" color="error" onClick={() => endCall(call._id)}>
                            <CallEnd />
                          </IconButton>
                        )}
                      </ListItem>
                    ))}
                  </List>
                ) : (
                  <Typography>No calls found</Typography>
                )
              ) : (
                filteredCustomers.map((user) => (
                  <Box
                    key={user._id}
                    sx={{ p: 1, cursor: "pointer" }}
                    onClick={() => setSelectedUser(user)}
                  >
                    <Stack direction="row" spacing={2} alignItems="center">
                      <StyledBadge overlap="circular" anchorOrigin={{ vertical: 'bottom', Horizontal: 'right' }}
                        variant={user?.is_active === true ? "dot" : "none"}>
                        <Avatar src={`${IMG_BASE_URL}/${user.profileImage}`} />
                      </StyledBadge>
                      <Typography>{user.name}</Typography>
                    </Stack>
                  </Box>
                ))
              )}
            </Box>
          </Card>
        </Grid>

        {/* Right Panel */}
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card sx={{ height: "88vh",width:'100%' }}>
            {selectedUser && tab !== 2 ? (
              <Box>
                {/* Header */}
                <Stack
                  direction="row"
                  alignItems="center"
                justifyContent="space-between"
                  sx={{ p: 1, backgroundColor: "#fdf4f4ff" }}
                >
                  <Stack direction="row" spacing={2} alignItems="center">
                    <StyledBadge overlap="circular" anchorOrigin={{ vertical: 'bottom', Horizontal: 'right' }}
                      variant={selectedUser?.is_active === true ? "dot" : "none"}>
                      <Avatar src={`${IMG_BASE_URL}/${selectedUser?.profileImage}`} />
                    </StyledBadge>
                    <Box>
                      <Typography variant="h6">{selectedUser.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Last seen: {renderTime(selectedUser.createdAt)}
                      </Typography>
                    </Box>
                  </Stack>
                  <Box sx={{display:'flex',alignItems:'center' ,gap:1}}>
                    <IconButton size="small" onClick={()=>startVideoCall(false)}>
                      <Call />
                    </IconButton>
                    <IconButton size="small"onClick={startCall}>
                      <Videocam />
                    </IconButton>
                  </Box>
                </Stack>

                {/* Messages */}
                <Box sx={{ height: "65vh",scrollbarWidth:'none', "&::-webkit-scrollbar":{display:'none'}, overflowY: "auto", p: 1 }}>
                  {loadingMessages ? (
                    <ChatSkeleton variant="messages" />
                  ) : combinedMessages.length > 0 ? (
                    combinedMessages?.map((msg) => <ChatMessage key={msg._id} msg={msg} selectedUser={selectedUser} />)
                  ) : (
                    <Typography>No messages yet</Typography>
                  )}
                </Box>
               <Box sx={{border: "1px solid #ddd", borderRadius: 2, mx: 1, backgroundColor: "#f8fbfcd1" }}> 
               {/* Reply */}
               <Stack direction="column" alignItems="left" sx={{ border: "1px solid #f9f5f5ff", borderRadius: 2, backgroundColor: "#ddd9d9d1", m:0.75, p: 1 }} >         
                  <Box direction="row" sx={{
                    display:'flex',
                    alignItems:'center',
                    justifyContent:'space-between'
                  }}>
                    <Typography variant="body1" sx={{ fontWeight:'bold', color:'secondary.main', fontSize:'12px'}}>{selectedUser.name}</Typography>
                   <CloseIcon sx={{color:'secondary.main', fontSize:'16px', cursor:'pointer', mt:-1.5}} />
                  </Box>
                   <Typography variant="body1" ><span>hey this dummy message</span></Typography>
               </Stack>
                 {/* Input */}
                <Stack direction="row" alignItems="center" spacing={1}>
                  <TextField
                    sx={{ flex: 1, }}
                    fullWidth
                    size="small"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Type your message"
                  />
                  <IconButton onClick={handleSend}>
                    <Send />
                  </IconButton>
                </Stack>
               </Box>
              </Box>
            ) : (
              <Box sx={{display:'flex',alignItems:'center',justifyContent:'center',height:'100%',my:'auto'}}>
                <Typography variant="h6">No message available select user</Typography>
              </Box>
            )}
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 3 }}>
          <Profile />
        </Grid>
      </Grid>

      {isCallOpen && selectedUser && (<>
        <button  onClick={startCall}>Call</button>
        <VideoCallModal
          open={isCallOpen}
          onEnd={() => setIsCallOpen(false)}
          callType="outgoing"
          currentUserId={currentUserId}
          otherUserId={otherUserId}
          callerName="John Doe"
          localStream={localStream} 
          remoteStream={remoteStream} 
          callAccepted={onCallAccepted}
         
        />
     </> )}
    </>
  );
};

export default Chat;
