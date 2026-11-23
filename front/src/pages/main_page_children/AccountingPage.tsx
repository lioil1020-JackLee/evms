import { Box, Paper, Tab, useTheme } from "@mui/material";
import TabContext from '@mui/lab/TabContext';
import TabList from '@mui/lab/TabList';
import TabPanel from '@mui/lab/TabPanel';
import { useState } from "react";
import AccountingPagePaid from "./accounting_page_components/AccountingPagePaid";
import AccountingPageFee from "./accounting_page_components/AccountingPageFee";

export default function AccountingPage() {
   const [value, setValue] = useState('1');
   const theme = useTheme();

   const handleChange = (event: React.SyntheticEvent, newValue: string) => {
      setValue(newValue);
   };

   return (
      <Box
         component={Paper}
         height={'78vh'}
         width={'100%'}
         sx={{
            bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : '',
            backdropFilter: 'blur(20px)',
            boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)' : '0 3px 5px 2px rgba(155, 155, 155, .3)',
         }}
      >
         <TabContext value={value} >
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }} >
               <TabList onChange={handleChange} aria-label="lab API tabs example">
                  <Tab label="卡片儲值報表" value="1" />
                  <Tab label="充電金額報表" value="2" />
               </TabList>
            </Box>
            <TabPanel value="1" ><AccountingPagePaid /></TabPanel>
            <TabPanel value="2"><AccountingPageFee /></TabPanel>
         </TabContext>
      </Box>
   );
};
