import { Paper, InputBase, IconButton, useTheme,  } from "@mui/material"
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SearchIcon from '@mui/icons-material/Search';
import { useKeyboard } from "../../../../public_components/KeyBoardContext";

interface ChargerSearchBarProps {
   searchLabel: string;
   handleSearchLabelChange: (label:string) => void;
   handleCleanSearchLabel: () => void;
}

export default function ChargerSearchBar({
   searchLabel, handleSearchLabelChange, handleCleanSearchLabel
}: ChargerSearchBarProps) {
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
      </Paper>
   )
}