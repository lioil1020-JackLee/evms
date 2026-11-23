import OutlinedInput from '@mui/material/OutlinedInput';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import ListItemText from '@mui/material/ListItemText';
import Select, { SelectChangeEvent } from '@mui/material/Select';
import Checkbox from '@mui/material/Checkbox';

const ITEM_HEIGHT = 48;
const ITEM_PADDING_TOP = 8;
const MenuProps = {
  PaperProps: {
    style: {
      maxHeight: ITEM_HEIGHT * 4.5 + ITEM_PADDING_TOP,
      width: 250,
    },
  },
};

const names = [
  {name: '新增用戶', id: 'CREATE'},
  {name: '更新用戶資料', id: 'UPDATE'},
  {name: '刪除用戶', id: 'DELETE'},
  {name: '卡片儲值', id: 'PAYMENT'},
];

interface HistoryPageEventSeletorProps {
  eventType: string[];
  handleChange: (event: SelectChangeEvent<string[]>) => void;
}

export default function HistoryPageEventSeletor({ eventType, handleChange }: HistoryPageEventSeletorProps) {

  return (
    <div>
      <FormControl sx={{ width:300 }} size='small'>
        <InputLabel>選擇事件</InputLabel>
        <Select
          multiple
          value={eventType}
          onChange={handleChange}
          input={<OutlinedInput label="選擇事件" />}
          renderValue={(selected) => selected.join(', ')}
          MenuProps={MenuProps}
        >
          {names.map((name) => (
            <MenuItem key={name.id} value={name.name}>
              <Checkbox checked={eventType.indexOf(name.name) > -1} />
              <ListItemText primary={name.name} />
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    </div>
  );
}