import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogTitle from '@mui/material/DialogTitle';

interface MonitorPageDeleteFloorDialogProps {
   open: boolean;
   handleSave: () => void;
   handleClose: () => void;
}

export default function MonitorPageDeleteFloorDialog({
   handleSave, open, handleClose }: MonitorPageDeleteFloorDialogProps) {

   const handleSubmit = () => {
      handleSave();
      handleClose();
   };

   return (
      <Dialog open={open} onClose={handleClose} >
         <DialogTitle>確定要刪除此區域?</DialogTitle>
         <DialogActions>
            <Button onClick={() => handleSubmit()} >確認</Button>
            <Button onClick={handleClose} color="error" >取消</Button>
         </DialogActions>
      </Dialog>
  );
}
