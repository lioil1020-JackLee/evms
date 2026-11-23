import { Menu, FormControl, FormLabel, RadioGroup, FormControlLabel, Radio } from '@mui/material';

type PublicMenuProps = {
   anchorEl : null | HTMLElement;
   open: boolean;
   filterType: string;
   handleClose: () => void;
   handleRadioChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function UserPageSearchFilterMenu ({ anchorEl, open, filterType, handleClose, handleRadioChange }: PublicMenuProps) {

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
                  mt: 2,
                  px: 3,
                  py: 1
               },
         }}
      >
         <FormControl>
            <FormLabel>搜索項目</FormLabel>
            <RadioGroup
               value={filterType}
               onChange={handleRadioChange}
            >
               <FormControlLabel value="Account" control={<Radio />} label="帳號" />
               <FormControlLabel value="Name" control={<Radio />} label="姓名" />
               <FormControlLabel value="CardId" control={<Radio />} label="卡號" />
            </RadioGroup>
         </FormControl>
      </Menu>
   );
};
