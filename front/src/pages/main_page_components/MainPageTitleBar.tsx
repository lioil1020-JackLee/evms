import { Typography, useTheme } from '@mui/material';

const breadcrumbNameMap: { [key: string]: string } = {
  '/': '主控台',
  '/charge_event': '充電事件',
  '/charger': '充電樁',
  '/user': '使用者',
  '/card': '卡片管理',
  '/tou': '時間電價',
  '/accounting': '時段報表',
  '/history': '歷史紀錄',
  '/modbus-reconciliation': 'Modbus 人工對帳'
};

export default function MainPageTitleBar({ location }: any ) {
  const theme = useTheme();

  return (
    <Typography
      variant="subtitle1"
      flexGrow={1}
      alignItems={'center'}
      sx={{ opacity: 0.8 }}
      color={theme.palette.mode === 'dark' ? 'darkbutton.light' : 'secondary.main' }
    >
      {`${'當前頁面'} › ${breadcrumbNameMap[location.pathname]}`}
    </Typography>
  );
}
