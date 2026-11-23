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
   error: boolean;
   info: string;
   handleAlertClose: () => void;
}

export default function ErrorAlert ({ error, handleAlertClose, info }: SuccessAlertProps) {
   return (
      <Snackbar
         open={error}
         autoHideDuration={5000}
         onClose={handleAlertClose}
         anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
         TransitionComponent={TransitionUp}
      >
         <Alert onClose={handleAlertClose} variant="filled" severity="error" sx={{ width: '100%' }} >
            {info}
         </Alert>
      </Snackbar>
   );
}
