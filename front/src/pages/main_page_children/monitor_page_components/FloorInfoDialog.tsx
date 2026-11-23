import * as React from 'react';
import { TransitionProps } from '@mui/material/transitions';
import { IconButton, Dialog, DialogContent, DialogContentText,
  DialogTitle, Slide } from '@mui/material';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined';

const Transition = React.forwardRef(function Transition(
  props: TransitionProps & {
    children: React.ReactElement<any, any>;
  },
  ref: React.Ref<unknown>,
) {
  return <Slide direction="up" ref={ref} {...props} />;
});

interface FloorInfoDialogProps {
  CI: string[];
}

export default function FloorInfoDialog({ CI }: FloorInfoDialogProps) {
  const [open, setOpen] = React.useState(false);

  const handleClickOpen = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  return (
    <React.Fragment>
      <IconButton  sx={{ position: 'absolute', top: '10px', left: '175px' }} onClick={handleClickOpen} >
          <ViewListOutlinedIcon />
      </IconButton>
      <Dialog
        open={open}
        TransitionComponent={Transition}
        keepMounted
        onClose={handleClose}
      >
        <DialogTitle>此區域充電樁ID</DialogTitle>
        <DialogContent>
          {CI.length > 0 ?
            CI.map((item) => (
              <DialogContentText key={item} >
                {item}
              </DialogContentText>
            ))
            :
            <DialogContentText>
              無
            </DialogContentText>
          }
        </DialogContent>
      </Dialog>
    </React.Fragment>
  );
}
