import * as React from 'react';
import Box from '@mui/material/Box';
import MenuIcon from '@mui/icons-material/Menu';
import SpeedDial from '@mui/material/SpeedDial';
import SpeedDialIcon from '@mui/material/SpeedDialIcon';
import SpeedDialAction from '@mui/material/SpeedDialAction';
import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import { useTheme } from '@mui/material';

const actions = [
  { icon: <AddIcon />, name: '新增' },
  { icon: <EditNoteRoundedIcon />, name: '編輯' },
  { icon: <ChatBubbleOutlineIcon color="success" />, name: 'Line綁定' },
  { icon: <DeleteOutlineOutlinedIcon color="error" />, name: '刪除' },
];

interface UserPageToolButtonProps {
  handleOnEdit: () => void;
  handleAddingUser: () => void;
  handleOnDelete: () => void;
  handleDialogOpen: () => void;
}

export default function UserPageToolButton({
  handleOnEdit, handleAddingUser, handleOnDelete, handleDialogOpen
}: UserPageToolButtonProps) {
  const [open, setOpen] = React.useState<boolean>(false);
  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const theme = useTheme();

  return (
    <Box sx={{ height: 320, transform: 'translateZ(0px)', flexGrow: 1, position: 'relative', top: '132px' }}>
      <SpeedDial
        ariaLabel="用戶工具欄"
        sx={{
            '& .MuiButtonBase-root': {
               bgcolor: 'rgba(0,0,0,0)',
               color: theme.palette.mode === 'dark' ? 'primary.main' : 'info.amin',
               boxShadow: 0,
               ':hover':{
                  bgcolor: 'rgba(0,0,0,0)',
               }
            }
        }}
        icon={<SpeedDialIcon icon={<MenuIcon />} openIcon={<CloseIcon />} />}
        direction='down'
        open={open}
        onClick={() => {setOpen(!open)}}
      >
        {actions.map((action) => (
          <SpeedDialAction
            key={action.name}
            icon={action.icon}
            tooltipTitle={action.name}
            onClick={
               action.name === '新增' ?
               () => handleAddingUser() :
               action.name === '刪除' ?
               () => handleOnDelete() :
               action.name === 'Line綁定' ?
               () => handleDialogOpen() :
               () => handleOnEdit()
            }
          />
        ))}
      </SpeedDial>
    </Box>
  );
}
