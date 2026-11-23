import { Menu, MenuItem, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

type PublicMenuProps = {
   anchorEl : null | HTMLElement;
   open: boolean;
   handleClose: () => void;
   menuItemList: {
      icon: JSX.Element;
      label: string;
      nav: string;
   }[];
}

export default function PublicMenu ({ anchorEl, open, handleClose, menuItemList }: PublicMenuProps) {

   return (
      <Menu
         anchorEl={anchorEl}
         anchorOrigin={{
            vertical: 'top',
            horizontal: 'right',
         }}
         transformOrigin={{
            vertical: 'top',
            horizontal: 'left',
         }}
         open={open}
         onClose={handleClose}
         sx={{
               '& .MuiMenu-paper':{
                  ml: 1,
                  mt: 4.5,
               },
         }}
      >
         {menuItemList.map((item) => (
            <MenuItem
               component={Link}
               to={item.nav}
               key={item.label}
            >
               <Typography mr={1}>{item.label}</Typography>
               {item.icon}
            </MenuItem>
         ))}
      </Menu>
   );
};
