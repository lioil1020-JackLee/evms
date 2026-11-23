import { Snackbar, Slide, SlideProps } from '@mui/material';
import { forwardRef } from 'react';
import MuiAlert, { AlertProps } from '@mui/material/Alert';

const Alert = forwardRef<HTMLDivElement, AlertProps>(function Alert(props, ref) {
   return <MuiAlert elevation={6} ref={ref} variant="filled" {...props} />;
});

function TransitionUp(props: SlideProps) {
   return <Slide {...props} direction="up" />;
}

interface SuccessAlertProps {
   success: boolean;
   info: string;
   handleAlertClose: () => void;
}

export default function SuccessAlert ({ success, handleAlertClose, info }: SuccessAlertProps) {
   return (
      <Snackbar
         open={success}
         autoHideDuration={5000}
         onClose={handleAlertClose}
         anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
         TransitionComponent={TransitionUp}
      >
         <Alert onClose={handleAlertClose} variant="filled" severity="success" sx={{ width: '100%' }} >
            {info}
         </Alert>
      </Snackbar>
   );
}
