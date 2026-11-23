import * as React from 'react';
import { IconButton, Box, Button, Dialog, DialogActions,
  DialogContent, DialogTitle, InputLabel, OutlinedInput,
  MenuItem, FormControl } from '@mui/material';
import Select, { SelectChangeEvent } from '@mui/material/Select';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import HorizontalRuleIcon from '@mui/icons-material/HorizontalRule';

interface SummerDate {
  startMonth: number | string;
  startDay: number | string;
  endMonth: number | string;
  endDay: number | string;
}

interface TouPageSummerDateSettingProps {
  handleSetSummerDate: (param: {start: number; end: number}) => void;
}

const ITEM_HEIGHT = 48;
const ITEM_PADDING_TOP = 8;
const MenuProps = {
  PaperProps: {
    style: {
      maxHeight: ITEM_HEIGHT * 5 + ITEM_PADDING_TOP,
    },
  },
};

const daysInMonth = (month: number) => {
  return [1, 3, 5, 7, 8, 10, 12].includes(month) ? 31 : [4, 6, 9, 11].includes(month) ? 30 : 29;
};

export default function TouPageSummerDateSetting({
  handleSetSummerDate }:TouPageSummerDateSettingProps) {
  const [open, setOpen] = React.useState(false);
  const [summerDate, setSummerDate] = React.useState<SummerDate>({
    startMonth: '',
    startDay: '',
    endMonth: '',
    endDay: ''
  });

  React.useEffect(() => {
    setSummerDate({
      startMonth: '',
      startDay: '',
      endMonth: '',
      endDay: ''
    });
  },[open])

  const handleChange = (event: SelectChangeEvent<string>, field: keyof SummerDate) => {
    const value = Number(event.target.value) || '';
    setSummerDate(prev => ({ ...prev, [field]: value }));
  };

  const handleClickOpen = () => {
    setOpen(true);
  };

  const handleClose = (event: React.SyntheticEvent<unknown>, reason?: string) => {
    if (reason !== 'backdropClick') {
      setOpen(false);
    }
  };

  const handleSubmit = () => {
    const start = parseInt(`${summerDate.startMonth}`+ String(summerDate.startDay).padStart(2, '0'));
    const end = parseInt(`${summerDate.endMonth}`+ String(summerDate.endDay).padStart(2, '0'));
    handleSetSummerDate({
      start: start,
      end: end
    });
    setOpen(false);
  };

  return (
    <div>
      <IconButton color="primary" onClick={handleClickOpen}>
        <CalendarMonthOutlinedIcon fontSize="small" />
      </IconButton>
      <Dialog disableEscapeKeyDown open={open} onClose={handleClose} maxWidth="lg">
        <DialogTitle>夏季時段設定</DialogTitle>
        <DialogContent>
          <Box component="form" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center' }}>
            {['start', 'end'].map((prefix) => (
              <div key={prefix} style={{ display: 'flex', alignItems: 'center' }} >
                <FormControl sx={{ m: 1, minWidth: 120 }}>
                  <InputLabel>月</InputLabel>
                  <Select
                    name={`${prefix}Month`}
                    value={summerDate[`${prefix}Month` as keyof SummerDate]}
                    onChange={(e:any) => handleChange(e, `${prefix}Month` as keyof SummerDate)}
                    input={<OutlinedInput label="月" />}
                    MenuProps={MenuProps}
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((i) => (
                      <MenuItem value={i} key={i}>
                        {i}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl sx={{ m: 1, minWidth: 120 }}>
                  <InputLabel>日</InputLabel>
                  <Select
                    name={`${prefix}Day`}
                    value={summerDate[`${prefix}Day` as keyof SummerDate]}
                    onChange={(e:any) => handleChange(e, `${prefix}Day` as keyof SummerDate)}
                    input={<OutlinedInput label="日" />}
                    MenuProps={MenuProps}
                  >
                    {Array.from(
                      {
                        length: daysInMonth(Number(summerDate[`${prefix}Month` as keyof SummerDate]) || 1)
                      },
                      (_, i) => i + 1
                    ).map((i) => (
                      <MenuItem value={i} key={i}>
                        {i}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                {prefix === 'start' && <HorizontalRuleIcon />}
              </div>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={handleSubmit}
            disabled={Object.values(summerDate).some(value => value === '')}
          >
            確認
          </Button>
          <Button onClick={handleClose} color="error">
            取消
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
