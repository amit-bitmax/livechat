  import React from "react";
import { Dialog, DialogTitle, DialogActions, Button } from "@mui/material";

const IncomingCallDialog = ({ open, callerName, onAccept, onReject }) => {
  return (
    <Dialog open={open}>
      <DialogTitle>{callerName} is calling...</DialogTitle>
      <DialogActions>
        <Button onClick={onReject} color="error">Reject</Button>
        <Button onClick={onAccept} color="success">Accept</Button>
      </DialogActions>
    </Dialog>
  );
};

export default IncomingCallDialog;
