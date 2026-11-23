import React from 'react';
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { ThemeProvider, createTheme } from '@mui/material';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { Dayjs } from 'dayjs';
import 'dayjs/locale/zh-tw';

const newTheme = (theme: any) => createTheme({
   ...theme,
})

interface MyDatePickerProps {
   initialDate: Dayjs | null;
   minDate: Dayjs | undefined;
   info: string;
   onDateChange: (date: Dayjs | null) => void;
}

const MyDatePicker: React.FC<MyDatePickerProps> = ({ initialDate, minDate, onDateChange, info }) => {

   return (
      <ThemeProvider theme={newTheme}>
         <LocalizationProvider dateAdapter={AdapterDayjs}  adapterLocale="zh-tw">
            <DatePicker
               label={info}
               slotProps={{ textField: { size: 'small' }}}
               format="YYYY/MM/DD"
               value={initialDate}
               minDate={minDate}
               onChange={onDateChange}
               sx={{
                  width: 180,
               }}

            />
         </LocalizationProvider>
      </ThemeProvider>
   );
};

export default MyDatePicker;
