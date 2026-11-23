import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogTitle from '@mui/material/DialogTitle';
import { useState } from 'react';
import { IconButton } from '@mui/material';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import { apiDelete } from '../../../public_functions/ApiFunctions';
import { useAlert } from '../../../public_components/AlertContext';

interface TouPageFileDeleteButtonProps {
   profile: string;
   currentFile: string;
   handleRefreshList: () => void;
   handleBackToNowUsedFile: () => void;
}

export default function TouPageFileDeleteButton({
   profile, currentFile, handleRefreshList, handleBackToNowUsedFile }: TouPageFileDeleteButtonProps) {
   const [open, setOpen] = useState<boolean>(false);
   const { showAlert } = useAlert();

   const handleOnDelete = () => {
      setOpen(true);
   };

   const handleClose = () => {
      setOpen(false);
   };

   const handleSubmit = () => {
      const deleteTou = async () => {
         const url = 'administration/tou/'+ profile;
         const token = localStorage.getItem('token');
         const json = await apiDelete(url, token);
         if (json.result === 'ok') {
            handleRefreshList();
            showAlert(`${profile}檔案刪除成功!`);
            if (currentFile === profile) {
               handleBackToNowUsedFile();
            }
         }
      };
      deleteTou();
   };

   return (
      <div>
         <IconButton color="error" onClick={handleOnDelete} >
            <DeleteOutlineOutlinedIcon fontSize="small" />
         </IconButton>
         <Dialog open={open} onClose={handleClose} >
            <DialogTitle>確定要刪除此電價檔案?</DialogTitle>
            <DialogActions>
               <Button onClick={() => handleSubmit()} >確認</Button>
               <Button onClick={handleClose} color="error" >取消</Button>
            </DialogActions>
         </Dialog>
      </div>

  );
}
