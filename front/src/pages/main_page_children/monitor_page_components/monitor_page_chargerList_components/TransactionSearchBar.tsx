import { Paper, InputBase, IconButton, useTheme, Divider, Box } from "@mui/material"
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SearchIcon from '@mui/icons-material/Search';
import MyDatePicker from "../../../../public_functions/DatePicker";
import { Dayjs } from "dayjs";
import FilterListOffOutlinedIcon from '@mui/icons-material/FilterListOffOutlined';
import { useKeyboard } from "../../../../public_components/KeyBoardContext";

interface TransactionSearchBarProps {
   searchLabel: string;
   selectedDay: Dayjs | null;
   handleSearchLabelChange: (label: string) => void;
   handleCleanSearchLabel: () => void;
   handleStartDateChange: (date: Dayjs | null) => void;
   handleCleanDateFilter: () => void;
}

export default function TransactionSearchBar({
   searchLabel, selectedDay, handleStartDateChange, handleSearchLabelChange, handleCleanSearchLabel, handleCleanDateFilter
}: TransactionSearchBarProps) {
   const theme = useTheme()
   const { openKeyboard, inputValue } = useKeyboard();

   const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
   };

   return (
      <Paper
         component={'form'}
         onSubmit={handleSearchSubmit}
         sx={{
            display: 'flex',
            alignItems: 'center',
            widht: '100%',
            height: 50,
            border: theme.palette.mode === 'light' ? 1 : 0,
            borderColor: 'divider',
            bgcolor: 'transparent'
         }}
      >
         <InputBase
            sx={{ ml: 3, flex: 1 }}
            placeholder={'搜尋欄'}
            value={searchLabel}
            onChange={(e) => handleSearchLabelChange(e.target.value)}
            onClick={() => {
               if (openKeyboard) {
                  handleSearchLabelChange(inputValue)
               }
            }}
         />
         {searchLabel &&
            <IconButton sx={{ p: '10px' }} onClick={handleCleanSearchLabel} >
               <CloseRoundedIcon />
            </IconButton>
         }
         <IconButton type="submit" sx={{ p: '10px' }} >
            <SearchIcon />
         </IconButton>
         <Divider orientation="vertical" />
         <Box paddingX={1}>
            <MyDatePicker
               initialDate={selectedDay}
               minDate={undefined}
               onDateChange={handleStartDateChange}
               info={'選擇日期'}
            />
         </Box>
         <Divider orientation="vertical" />
         <IconButton type="submit" sx={{ p: '10px' }} onClick={handleCleanDateFilter} color='error' >
            <FilterListOffOutlinedIcon />
         </IconButton>
      </Paper>
   )
}