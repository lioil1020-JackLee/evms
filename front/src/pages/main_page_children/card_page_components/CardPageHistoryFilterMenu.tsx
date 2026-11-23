import { Menu, FormControl, FormLabel, RadioGroup, FormControlLabel, Radio } from '@mui/material';

type PublicMenuProps = {
   anchorEl : null | HTMLElement;
   open: boolean;
   filterType: string;
   handleClose: () => void;
   handleRadioChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function CardPageHistoryFilterMenu ({ anchorEl, open, filterType, handleClose, handleRadioChange }: PublicMenuProps) {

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
               <FormControlLabel value="LastUpdate" control={<Radio />} label="時間" />
               <FormControlLabel value="Paid" control={<Radio />} label="加值金額" />
            </RadioGroup>
         </FormControl>
      </Menu>
   );
};
