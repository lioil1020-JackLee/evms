import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogTitle from '@mui/material/DialogTitle';
import { useMessage } from '../../../public_components/MessageContext';
import { apiPut } from '../../../public_functions/ApiFunctions';
import { useAlert } from '../../../public_components/AlertContext';
import { getCurrentTime } from '../../../public_functions/CurrentTime';

interface TouPageRunThisDialogProps {
   open: boolean;
   file: string;
   handleClose: () => void;
   handleSetNowUseFile: (file:string) => void;
}

export default function TouPageRunThisDialog({ open, file, handleClose, handleSetNowUseFile }: TouPageRunThisDialogProps) {
   const { showAlert } = useAlert();
   const { addMessage } = useMessage();

   const handleSubmit = () => {
      const body = {
         Tou: file
      }
      const postTouSet = async () => {
         const url = 'administration/touSet';
         const token = localStorage.getItem('token');
         const json = await apiPut(url, token, body);
         if (json.result === 'ok') {
            handleSetNowUseFile(file);
            showAlert(`${file}檔案套用成功!`);
            addMessage(`${getCurrentTime()}套用了新的時間電價`);
            handleClose();
         }
      };
      postTouSet();
   };

   return (
      <Dialog open={open} onClose={handleClose} >
         <DialogTitle>確定要套用此電價檔案?</DialogTitle>
         <DialogActions>
            <Button onClick={() => handleSubmit()} >確認</Button>
            <Button onClick={handleClose} color="error" >取消</Button>
         </DialogActions>
      </Dialog>
  );
}