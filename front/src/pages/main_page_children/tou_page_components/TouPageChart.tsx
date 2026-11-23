import { useState, useEffect, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { TouData, TimePeriod } from '../../../interfaces';
import { Box, Typography } from '@mui/material';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import AcUnitOutlinedIcon from '@mui/icons-material/AcUnitOutlined';

interface TouPageChartProps {
  touData: TouData | undefined;
  day: 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU';
}

const convertTime = (time: number): string => {
  const hours = Math.floor(time / 100);
  const minutes = time % 100;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
};

const chartTitle = {
  SSA: '夏季週六電價',
  SN: '夏季平日電價',
  SSU: '夏季週日電價',
  NN: '非夏季平日電價',
  NSA: '非夏季週六電價',
  NSU: '非夏季週日電價',
};

const colorList = [
  '#9b8bba',
  '#e098c7',
  '#8fd3e8',
  '#71669e',
  '#cc70af',
  '#7cb4cc',
];

const times: string[] = [];
for (let i = 0; i <= 24; i++) { // 注意這裡改成 <= 24
  for (let j = 0; j < 60; j += 30) {
    if (i === 24 && j > 0) { // 跳過 24:30
      break;
    }
    times.push(`${i.toString().padStart(2, '0')}:${j.toString().padStart(2, '0')}`);
  }
}

export default function TouPageChart({ touData, day }: TouPageChartProps) {
  const [data, setData] = useState<Record<string, any>[]>([]);

  const apiData = {
    SSA: touData?.data.summer.saturday,
    SN: touData?.data.summer.normal_day,
    SSU: touData?.data.summer.sunday,
    NN: touData?.data.non_summer.normal_day,
    NSA: touData?.data.non_summer.saturday,
    NSU: touData?.data.non_summer.sunday,
  };

  useEffect(() => {
    if (touData && apiData[day]) {
      setData(
        (apiData[day] as TimePeriod[]).map((item, index) => ({
          value: [
            convertTime(item.start),
            convertTime(item.end),
            item.price,
            item.name,
          ],
          itemStyle: {
            color: colorList[index],
          },
        }))
      );
    }
  }, [touData, day]);

  const option = useMemo(() => {
    return {
      tooltip: {},
      xAxis: {
        type: 'category',
        data: times,
        name: '時間 (小時)',
        nameLocation: 'middle',
        boundaryGap: false,
        nameGap: 30,
        axisLabel: {
          interval: 5,
        },
        max: times.length - 1
      },
      yAxis: {
        type: 'value',
        name: '電價 (元/度)',
        splitLine: {
          show: false
        },
        axisLine: {
          show: true
        }
      },
      series: [
        {
          type: 'custom',
          renderItem: function(params:any, api:any) {
              var x0 = api.coord([api.value(0), 0])[0];
              var x1 = api.coord([api.value(1), 0])[0];
              var y0 = api.coord([api.value(0), 0])[1];
              var y1 = api.coord([api.value(0), api.value(2)])[1];
              var style = api.style();
              return {
                  type: 'rect',
                  shape: {
                      x: x0,
                      y: y0,
                      width: x1 - x0,
                      height: y1 - y0
                  },
                  style: style
              };
          },
          label: {
            show: true,
            position: 'top',
          },
          dimensions: ['起始時間', '結束時間', '電價'],
          encode: {
            x: [0, 1],
            y: 2,
            tooltip: [0, 1, 2],
            itemName: 3,
          },
          data: data,
        },
      ],
    }
  },[data, day])

  return (
    <div>
      <Box display={'flex'}  mb={-3} ml={1} mt={1} >
        {day[0] === 'S' ?
          <WbSunnyOutlinedIcon color="warning" />
          :
          <AcUnitOutlinedIcon color="primary" />
        }
        <Typography color="darkbutton.light" ml={1} >
          {chartTitle[day]}
        </Typography>
      </Box>
      <ReactECharts option={option} style={{ width: '100%', height: '25vh', marginBottom: -7 }} />
    </div>
  );
}
