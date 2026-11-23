import { Box, Button, Divider, Paper, TextField, Typography, useTheme } from "@mui/material";
import { useEffect, useState } from "react";
import { AuditLog } from "../../interfaces";
import { apiGet } from "../../public_functions/ApiFunctions";
import FilterListIcon from '@mui/icons-material/FilterList';
import HistoryPageEventSeletor from "./history_page_components/HistoryPageEventSelector";
import HistoryPageForm from "./history_page_components/HistoryPageForm";
import MyDatePicker from "../../public_functions/DatePicker";
import dayjs, { Dayjs } from 'dayjs';
import RemoveIcon from '@mui/icons-material/Remove';
import utc from 'dayjs/plugin/utc';
import EventNoteIcon from '@mui/icons-material/EventNote';
import { SelectChangeEvent } from '@mui/material/Select';
import { useKeyboard } from "../../public_components/KeyBoardContext";

dayjs.extend(utc);

function formatToId(name: string) {
  switch (name) {
    case '新增用戶':
      return 'CREATE';
    case '更新用戶資料':
      return 'UPDATE';
    case '刪除用戶':
      return 'DELETE';
    case '卡片儲值':
      return 'PAYMENT';
    default:
      return ''
  }
};

export default function HistoryPage() {
  const [logData, setLogData] = useState<AuditLog[] | undefined>(undefined);
  const [filteredData, setFilteredData] = useState<AuditLog[] | undefined>(undefined);
  const [account, setAccount] = useState<string>('');
  const [eventList, setEventList] = useState<string[]>([]);
  const [startDate, setStartDate] = useState<Dayjs | null>(null);
  const [endDate, setEndDate] = useState<Dayjs | null>(null);
  const [searchStart, setSearchStart] = useState<number | null>(null);
  const [searchEnd, setSearchEnd] = useState<number | null>(null);
  const [showingData, setShowingData] = useState<AuditLog[] | []>([]);
  const theme = useTheme();
  const { openKeyboard, inputValue } = useKeyboard();

  ///初始讀取所有資料-------------
  useEffect(() => {
    const getAllLog = async () => {
      const url = 'administration/auditLog';
      const token = localStorage.getItem('token');
      const json = await apiGet(url, token);
      if (json) {
        setLogData(json);
      }
    };
    getAllLog();
  }, []);

  ///時段過濾----------------------------
  useEffect(() => {
    if (searchStart && searchEnd) {
      const newData = filteredData ? filteredData.filter(
        item => item.LastUpdate >= searchStart && item.LastUpdate <= searchEnd
      ).reverse() : [];
      setShowingData(newData);
    }
  }, [searchEnd, searchStart])


  const handleAccountChange = (value: string) => {
    setAccount(value);
  };

  const handleEventChange = (event: SelectChangeEvent<string[]>) => {
    const {
      target: { value },
    } = event;
    setEventList(
      typeof value === 'string' ? value.split(',') : value,
    );
  };

  const handleStartDateChange = (date: Dayjs | null) => {
    const timestamp = dayjs(date).utc().valueOf();
    setStartDate(date);
    setSearchStart(timestamp / 1000);
  };

  const handleEndDateChange = (date: Dayjs | null) => {
    const timestamp = dayjs(date).utc().valueOf();
    setEndDate(date);
    setSearchEnd(timestamp / 1000 + 86400);
  };

  const handleClean = () => {
    setAccount('');
    setShowingData([]);
    setEventList([]);
  };

  const handleCleanTime = () => {
    setEndDate(null);
    setStartDate(null);
    setSearchStart(null);
    setSearchEnd(null);
    if (filteredData) {
      setShowingData([...filteredData]);
    } else {
      setShowingData([]);
    }
  };

  const handleSearch = () => {
    setEndDate(null);
    setStartDate(null);
    setSearchStart(null);
    setSearchEnd(null);
    if (!account && eventList.length === 0 && logData) {
      setShowingData([...logData]);
      setFilteredData([...logData]);
    } else {
      if (logData) {
        const matchAccountData = account ?
          logData.filter(item => item.Account === account) : logData;
        const matchEventData = eventList.length !== 0 ? matchAccountData.filter((item) => {
          return eventList.some((eventName) => item.EventName.includes(formatToId(eventName)));
        }) : matchAccountData;
        setFilteredData([...matchEventData])
        setShowingData([...matchEventData]);
      }
    }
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
      <Typography py={1.5} px={2} variant="subtitle2" color={'primary.main'} >用戶紀錄查詢</Typography>
      <Divider />
      <Box px={'24px'} pt={'24px'} >
        <Box display={'flex'} alignItems={'center'} >
          <FilterListIcon />
          <Typography px={2} >用戶帳號</Typography>
          <TextField
            autoComplete="off"
            placeholder="所有用戶"
            value={account}
            onChange={(e) => handleAccountChange(e.target.value)}
            onClick={() => {
              if (openKeyboard) {
                handleAccountChange(inputValue);
              }
            }}
            size="small"
          />
          <Typography pl={3} pr={2} >事件</Typography>
          <HistoryPageEventSeletor
            eventType={eventList}
            handleChange={handleEventChange}
          />
          <Button variant="outlined" sx={{ ml: 3 }} onClick={handleSearch} >
            搜尋
          </Button>
          <Button variant="outlined" color="error" sx={{ ml: 3 }} onClick={handleClean} >
            清除
          </Button>
          <Box flexGrow={1}></Box>
          {filteredData &&
            <>
              <EventNoteIcon />
              <Typography px={2} >時段過濾</Typography>
              <MyDatePicker
                initialDate={startDate}
                minDate={undefined}
                onDateChange={handleStartDateChange}
                info={'起始日期'}
              />
              <RemoveIcon />
              <MyDatePicker
                initialDate={endDate}
                minDate={startDate ? startDate : undefined}
                onDateChange={handleEndDateChange}
                info={'結束日期'}
              />
              <Box pl={2} >
                <Button variant="outlined" color="error" onClick={handleCleanTime} >清除時段</Button>
              </Box>
            </>
          }
        </Box>
      </Box>
      <HistoryPageForm showingData={showingData} />
    </Box>
  );
};