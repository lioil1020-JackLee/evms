import { MouseEvent, useState, useRef, useEffect } from 'react';
import { Box, Button, keyframes, Paper, Select, Slider, Divider, styled, TextField, Tooltip,
   Typography, FormControl, MenuItem } from '@mui/material';
import SvgBoxGrid from './SvgBoxGrid';
import { ChargerDetail, FloorList, StatusData } from '../../../interfaces';
import MonitorPageSvgTool from './MonitorPageSvgTool';
import { useTheme } from '@mui/material';
import MonitorPageAddFloorDialog from './MonitorPageAddFloorDialog';
import MonitorPageDeleteFloorDialog from './MonitorPageDeleteFloorDialog';
import { useAlert } from '../../../public_components/AlertContext';
import { apiDelete, apiGet, apiPut } from '../../../public_functions/ApiFunctions';
import { useData } from '../../../public_components/ChargerContext';
import { useFloorList } from '../../../public_components/FloorListContext';
import FloorInfoDialog from './FloorInfoDialog';
import { useOutletContext } from 'react-router-dom';
import ChargerSvgInfoMenu from './ChargerSvgInfoMenu';
import {
   determineSPCStatusColor,
   determineTPCStatusColorC1,
   determineTPCStatusColorC2
} from '../../../public_functions/DetermineStatusColor';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';

const Circle = styled('circle')``;
const Rect = styled('rect')``;
const G = styled('g')``;
const Text = styled('text')``;
const Line = styled('line')``;

const svgWidth = '100%';
const svgHeight = '100%';
const gridWidth = 4.25;

const dash = keyframes`
   to {
      stroke-dashoffset: -20;
   }
`;

export default function MonitorPageSvgBox() {
   const [isFirstRun, setIsFirstRun] = useState(true);
   const [mod, setMod] = useState<string>('look');
   const [isAddFloor, setIsAddFloor] = useState<boolean>(false);
   const [isDeleteFloor, setIsDeleteFloor] = useState<boolean>(false);
   const [selectedFloor, setSelectedFloor] = useState<string>('');
   const [floorList, setFloorList] = useState<FloorList[]>([]);
   const [selectedCI, setSeletedCI] = useState<string>('');
   const [clickSvgCI, setClickSvgCI] = useState<string>('');
   const [selectedText, setSelectedText] = useState<number | null>(null);
   const [textBoxOrigin, setTextBoxOrigin] = useState<{ x: number, y: number } | null>(null);
   const [textFieldPosition, setTextFieldPosition] = useState<{ x: number, y: number } | null>(null);
   const [mousePosition, setMousePosition] = useState<{ x: number, y: number }>({ x: 0, y: 0 });
   const [isMove, setIsMove] = useState<boolean>(false);
   const [movingCI, setMovingCI] = useState<string>('');
   const [anchorEl, setAnchorEl] = useState<Element | null>(null);
   const svgRef = useRef<SVGSVGElement>(null);
   const theme = useTheme();
   const { showAlert, showError } = useAlert();
   const { data, refreshChargerData } = useData();
   const { floorListApi, refreshFloorList } = useFloorList();
   const statusData: StatusData[] | null = useOutletContext();
   const getToken = () => localStorage.getItem('token');
   const menuOpen = Boolean(anchorEl);
   const [sliderValue, setSliderValue] = useState(0);
   const svgViewBoxValue = {
      minX: 0,
      minY: 0,
      width: 1300,
      height: 555
   }
   const [toBeDeletedId, setToBeDeletedId] = useState<string[]>([])

   const nowFloorData = floorList.find(item => item.Name === selectedFloor)

   const nowPageSCIList = nowFloorData ?
      nowFloorData.Svg.singlePlugEV.map((charger) => {
         return charger.chargerId
      }) :
      [];

   const nowPageTCIList = nowFloorData ?
      nowFloorData.Svg.twoPlugEV.map((charger) => {
         return charger.chargerId
      }) :
      [];

   const nowPageAllCIList = [...nowPageSCIList, ...nowPageTCIList];

   // 初始化樓層資料讀入
   useEffect(() => {
      if (floorListApi) {
         setFloorList([...floorListApi]);
      } else {
         refreshFloorList();
      }
   }, [floorListApi]);

   useEffect(() => {
      if (floorList.length > 0 && isFirstRun) {
         setSelectedFloor(floorList[0].Name)
         setIsFirstRun(false)
      }
   }, [floorList])

   useEffect(() => {
      if (mod === 'edit' && floorList.length > 0) {
         if (floorList[0].Svg.singlePlugEV.length > 0) {
            setSliderValue(floorList[0].Svg.singlePlugEV[0].size)
         } else if (floorList[0].Svg.twoPlugEV.length > 0) {
            setSliderValue(floorList[0].Svg.twoPlugEV[0].size)
         }
      }
      if (mod === 'look') {
         setToBeDeletedId([])
         setTextBoxOrigin(null)
         setTextFieldPosition(null)
      }
   }, [mod])

   const changeMode = (mode: string) => {
      setMod(mode);
   };

   const handleChangeSeletedCI = (id: string) => {
      setSeletedCI(id);
   };

   //(id) => connect
   const handleConnectedCI = async () => {
      if (!selectedCI) {
         showError('無selectedCI');
         return;
      }
      try {
         const detailData = await getChargerDetail(selectedCI);
         const result = await connectedCharger(detailData);

         if (result === 'ok') {
            showAlert(`${detailData.Alias}充電樁已綁定!`);
            refreshChargerData();
         } else {
            showError('資料綁定失敗!');
         }
      } catch (error) {
         showError('API請求失敗');
      }
   };

   //(id) => disconnect
   const handleDisconnectedCI = async (id: string) => {
      try {
         const detailData = await getChargerDetail(id);
         const result = await disconnectedCharger(detailData);

         if (result === 'ok') {
            refreshChargerData();
         } else {
            showError('資料綁定失敗!');
         }
      } catch (error) {
         showError('API請求失敗');
      }
   };

   // (id) => charger詳細資料
   const getChargerDetail = async (chargerId: string) => {
      const url = `administration/charger/${chargerId}`;
      const token = getToken();

      const json = await apiGet(url, token);
      if (!json) throw new Error('No data returned from apiGet');

      return { ...json };
   };

   // 充電樁的綁定狀態改為1---新增svg上charger時使用
   const connectedCharger = async (detailData: ChargerDetail) => {
      const body = {
         ChargerId: detailData.ChargerId,
         RatedPower: detailData.RatedPower,
         Alias: detailData.Alias,
         Exclusive: detailData.Exclusive,
         Mode: detailData.Mode,
         IsConnected: 1
      };
      const url = 'administration/charger';
      const token = getToken();

      const json = await apiPut(url, token, body);
      if (!json) throw new Error('No data returned from apiPut');

      return json.result;
   };

   // 充電樁的綁定狀態改為0---刪除svg上charger時使用
   const disconnectedCharger = async (detailData: ChargerDetail) => {
      const body = {
         ChargerId: detailData.ChargerId,
         RatedPower: detailData.RatedPower,
         Alias: detailData.Alias,
         Exclusive: detailData.Exclusive,
         Mode: detailData.Mode,
         IsConnected: 0
      };
      const url = 'administration/charger';
      const token = getToken();

      const json = await apiPut(url, token, body);
      if (!json) throw new Error('No data returned from apiPut');

      return json.result;
   };

   // 新增單槍charger功能
   const handlePutSinglePlug = async (name: string, x: number, y: number) => {
      const newList = floorList.map((obj) => {
         if (obj.Name === name) {
            return {
               ...obj,
               Svg: {
                  ...obj.Svg,
                  singlePlugEV: [
                     ...obj.Svg.singlePlugEV,
                     {
                        x: x,
                        y: y,
                        size: obj.Svg.singlePlugEV.length > 0 ? obj.Svg.singlePlugEV[0].size : 12,
                        rotate: 0,
                        chargerId: selectedCI,
                        marking: false
                     }
                  ]
               }
            }
         }
         return obj;
      })
      console.log(newList);
      const body = {
         Data: newList
      };
      const url = 'administration/floor';
      const token = localStorage.getItem('token');
      const json = await apiPut(url, token, body);
      if (json) {
         if (json.result === 'ok') {
            refreshFloorList();
            handleConnectedCI();
            setMod('look');
         } else {
            console.log(json);
         }
      }
   };

   // 新增雙槍charger功能
   const handlePutTwoPlug = async (name: string, x: number, y: number) => {
      const newList = floorList.map((obj) => {
         if (obj.Name === name) {
            return {
               ...obj,
               Svg: {
                  ...obj.Svg,
                  twoPlugEV: [
                     ...obj.Svg.twoPlugEV,
                     {
                        x: x,
                        y: y,
                        size: obj.Svg.twoPlugEV.length > 0 ? obj.Svg.twoPlugEV[0].size : 12,
                        rotate: 0,
                        chargerId: selectedCI,
                        marking: false
                     }
                  ]
               }
            }
         }
         return obj;
      })
      const body = {
         Data: newList
      };
      const url = 'administration/floor';
      const token = localStorage.getItem('token');
      const json = await apiPut(url, token, body);
      if (json) {
         if (json.result === 'ok') {
            refreshFloorList();
            handleConnectedCI();
            setMod('look');
         }
      }
   };


   // 關閉新增樓層框
   const handleCloseAddFloorDialog = () => {
      setIsAddFloor(false);
   };

   // 關閉刪除確認框
   const handleCloseDeleteDialog = () => {
      setIsDeleteFloor(false);
   };

   // 刪除樓層
   const handleDeleteFloor = async () => {
      if (floorList.length > 1) {
         if (floorList[0].Name === selectedFloor) {
            setSelectedFloor(floorList[1].Name)
         } else {
            setSelectedFloor(floorList[0].Name)
         }
      } else {
         setSelectedFloor('')
      }
      const url = 'administration/floor/' + selectedFloor;
      const token = localStorage.getItem('token');
      const json = await apiDelete(url, token);
      if (json) {
         if (json.result === 'ok') {
            refreshFloorList();
            showAlert('已刪除區域');
            nowPageAllCIList.map((id) => {
               handleDisconnectedCI(id);
            })
         }
      }
   };

   // Charger-Functions------------------------------------------------------------------------------------------------------------------->
   //
   const handleClickSvgCharger = (event: MouseEvent<SVGGElement>, id: string) => {
      if (mod === 'look') {
         setAnchorEl(event.currentTarget);
      }
      setClickSvgCI(id);
   };

   const handleDeleteChargerSvg = () => {
      const newList = floorList.map((floor) => {
         if (floor.Name === selectedFloor) {
            const singlePlug = floor.Svg.singlePlugEV.filter(item => item.chargerId !== clickSvgCI);
            const twoPlug = floor.Svg.twoPlugEV.filter(item => item.chargerId !== clickSvgCI);
            return {
               ...floor,
               Svg: {
                  ...floor.Svg,
                  singlePlugEV: singlePlug,
                  twoPlugEV: twoPlug
               }
            };
         }
         return floor;
      });

      setFloorList([...newList])
      setToBeDeletedId([...toBeDeletedId, clickSvgCI])
      setClickSvgCI('')
   };

   const handleChargerSvgRotate = () => {
      const newList = floorList.map((floor) => {
         if (floor.Name === selectedFloor) {
            const singlePlug = floor.Svg.singlePlugEV.map((item) => {
               if (item.chargerId === clickSvgCI) {
                  return {
                     ...item,
                     rotate: item.rotate - 45
                  }
               }
               return item;
            });
            const twoPlug = floor.Svg.twoPlugEV.map((item) => {
               if (item.chargerId === clickSvgCI) {
                  return {
                     ...item,
                     rotate: item.rotate - 45
                  }
               }
               return item;
            });
            return {
               ...floor,
               Svg: {
                  ...floor.Svg,
                  singlePlugEV: singlePlug,
                  twoPlugEV: twoPlug
               }
            };
         }
         return floor;
      });
      setFloorList(newList);
   };

   const handleChargerMouseDown = (event: MouseEvent<SVGGElement>) => {
      if (mod !== 'edit') return;
      setIsMove(true);
      setMovingCI(event.currentTarget.id);
      setClickSvgCI(event.currentTarget.id);
   };

   const handleChargerMove = (newX: number, newY: number) => {
      if (mod !== 'edit' || !isMove) return;
      const newList = floorList.map((floor) => {
         if (floor.Name === selectedFloor) {
            const singlePlug = floor.Svg.singlePlugEV.map((item) => {
               if (item.chargerId === movingCI) {
                  return {
                     ...item,
                     x: newX,
                     y: newY
                  }
               }
               return item;
            });
            const twoPlug = floor.Svg.twoPlugEV.map((item) => {
               if (item.chargerId === movingCI) {
                  return {
                     ...item,
                     x: newX,
                     y: newY
                  }
               }
               return item;
            });
            return {
               ...floor,
               Svg: {
                  ...floor.Svg,
                  singlePlugEV: singlePlug,
                  twoPlugEV: twoPlug
               }
            };
         }
         return floor;
      });
      setFloorList(newList);
   }

   const handleChargerMouseUp = () => {
      if (mod !== 'edit') return;
      setIsMove(false);
      setMovingCI('');
   }
   //--------------------------------------------------------------------------------------------------------------------------------------->

   // SVG-Functions------------------------------------------------------------------------------------------------------------------------->
   //
   const handleSvgMouseMove = (event: MouseEvent) => {
      const mouseEvent = event as unknown as MouseEvent;
      if (svgRef.current) {
         const svg = svgRef.current;
         const point = svg.createSVGPoint();
         point.x = mouseEvent.clientX;
         point.y = mouseEvent.clientY;

         const screenCTM = svg.getScreenCTM();
         if (screenCTM) {
            const cursorPoint = point.matrixTransform(screenCTM.inverse());
            const x = Math.round(cursorPoint.x / gridWidth) * gridWidth;
            const y = Math.round(cursorPoint.y / gridWidth) * gridWidth;
            setMousePosition({ x: x, y: y });
            handleChargerMove(x, y)
         }
      }
   }

   const handleSvgClick = (event: MouseEvent<SVGSVGElement>, name: string) => {
      if (svgRef.current) {
         const svg: SVGSVGElement = svgRef.current;
         const point = svg.createSVGPoint();
         point.x = event.clientX;
         point.y = event.clientY;
         const cursorPoint = point.matrixTransform(svg.getScreenCTM()?.inverse());
         if (mod === 'addSingle') {
            handlePutSinglePlug(name, mousePosition.x, mousePosition.y);
         }
         if (mod === 'addTwo') {
            handlePutTwoPlug(name, mousePosition.x, mousePosition.y);
         }
         if (mod === 'addText') {
            setTextBoxOrigin({
               x: cursorPoint.x - 5,
               y: cursorPoint.y - 5
            })
         }
      }
   };
   //--------------------------------------------------------------------------------------------------------------------------------------->

   // 點擊主Paper時的功能
   const handlePaperClick = (event: MouseEvent) => {
      if (mod === 'addText' && !textFieldPosition) {
         const x = event.nativeEvent.offsetX;
         const y = event.nativeEvent.offsetY;
         setTextFieldPosition({
            x: x,
            y: y
         })
      }
   }

   // 新增文字功能
   const handleAddText = (e: any) => {
      if (e.key === 'Enter' && textBoxOrigin) {
         const newList = floorList.map((floor, index) => {
            if (floor.Name === selectedFloor) {
               return {
                  ...floor,
                  Svg: {
                     ...floor.Svg,
                     text: [
                        ...floor.Svg.text,
                        {
                           x: textBoxOrigin.x,
                           y: textBoxOrigin.y,
                           content: e.target.value
                        }
                     ]
                  }
               }
            }
            return floor;
         })
         setFloorList(newList);
         setTextBoxOrigin(null);
         setTextFieldPosition(null);
         setMod('text')
      }
   };

   // 刪除文字功能
   const handleDeleteText = () => {
      if (selectedText !== null) {
         const newList = floorList.map((floor) => {
            if (floor.Name === selectedFloor) {
               return {
                  ...floor,
                  Svg: {
                     ...floor.Svg,
                     text: [
                        ...floor.Svg.text.slice(0, selectedText),
                        ...floor.Svg.text.slice(selectedText + 1),
                     ]
                  }
               };
            }
            return floor;
         });

         setFloorList([...newList])
         setSelectedText(null)
      }
   }

   // 更換底圖功能
   const handleChangeBackgroundImg = async (fileName: string) => {
      const newList = floorList.map((floor, index) => {
         if (floor.Name === selectedFloor) {
            return {
               ...floor,
               BgPicture: fileName
            }
         }
         return floor;
      })
      const body = {
         Data: newList
      };
      const url = 'administration/floor';
      const token = localStorage.getItem('token');
      const json = await apiPut(url, token, body);
      if (json) {
         if (json.result === 'ok') {
            refreshFloorList();
            showAlert('底圖已套用');
         } else {
            showError('底圖套用失敗');
         }
      }
   };

   // 關閉charger資訊框
   const handleMenuClose = () => {
      setAnchorEl(null);
      setTimeout(() => setClickSvgCI(''), 200);
   };

   // (id) => chargerList.alias
   const getChargerName = (id: string) => {
      if (data) {
         const charger = data.find(item => item.ChargerId === id)
         if (charger) {
            return charger.Alias ? charger.Alias : '未命名'
         } else {
            return ''
         }
      } else {
         return ''
      }
   }

   // 修改充電樁點位尺寸功能
   const handleSizeChange = (_: any, newValue: number | number[]) => {
      if (typeof newValue === 'number') {
         setSliderValue(newValue)
         const newList = floorList.map((floor) => {
            if (floor.Name === selectedFloor) {
               return {
                  ...floor,
                  Svg: {
                     ...floor.Svg,
                     singlePlugEV: floor.Svg.singlePlugEV.map((item) => {
                        return {
                           ...item,
                           size: sliderValue
                        }
                     }),
                     twoPlugEV: floor.Svg.twoPlugEV.map((item) => {
                        return {
                           ...item,
                           size: sliderValue
                        }
                     })
                  }
               }
            }
            return floor;
         });
         setFloorList(newList)
      }
   }

   // 點位tooltip
   const chargerTooltip = (id: string) => (
      <div>
         充電樁名稱: <em style={{ color: theme.palette.primary.main }}>{getChargerName(id)}</em><br />
         充電樁ID: <em style={{ color: theme.palette.primary.main }}>{id}</em>
      </div>
   )

   const handleSetSelectedFloor = (name: string) => {
      setSelectedFloor(name)
      setMod('look')
   }

   return (
      <>
         {floorList.length > 0 && nowFloorData ?
            <Paper
               sx={{
                  position: 'relative',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  width: '100%',
                  height: '100%',
                  paddingBottom: 5,
                  paddingTop: 7,
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.8)',
                  boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)' : '0 3px 5px 2px rgba(155, 155, 155, .3)',
                  backdropFilter: 'blur(10px)'
               }}
               onClick={handlePaperClick}
            >
               <MonitorPageSvgTool
                  mod={mod}
                  clickSvgCI={clickSvgCI}
                  floorList={floorList}
                  selectedText={selectedText}
                  toBeDeletedId={toBeDeletedId}
                  handleDeleteText={handleDeleteText}
                  changeMode={changeMode}
                  handleChangeSeletedCI={handleChangeSeletedCI}
                  handleDelete={handleDeleteChargerSvg}
                  handleRotate={handleChargerSvgRotate}
                  handleChangeBackgroundImg={handleChangeBackgroundImg}
                  handleDisconnectedCI={handleDisconnectedCI}
               />
               <FormControl sx={{ position: 'absolute', top: '15px', left: '50px', minWidth: 120 }}>
                  <Select
                     value={selectedFloor}
                     onChange={(event: any) => { setSelectedFloor(event.target.value); setMod('look') }}
                     sx={{ height: 30 }}
                  >
                     {floorList?.map((floor, index) => (
                        <MenuItem key={index} value={floor.Name}>
                           {floor.Name}
                        </MenuItem>
                     ))}
                  </Select>
               </FormControl>
               <FloorInfoDialog CI={nowPageAllCIList} />
               <>
                  <Button
                     onClick={() => setIsAddFloor(true)}
                     variant='outlined'
                     startIcon={<AddOutlined />}
                     sx={{
                        position: 'absolute',
                        top: '15px',
                        right: '130px'
                     }}
                     size='small'
                  >
                     新增區域
                  </Button>
                  <Button
                     onClick={() => setIsDeleteFloor(true)}
                     variant='outlined'
                     startIcon={<DeleteOutline />}
                     sx={{
                        position: 'absolute',
                        top: '15px',
                        right: '10px'
                     }}
                     size='small'
                     color='error'
                  >
                     刪除此區域
                  </Button>
               </>
               <Divider />
               <Box
                  sx={{
                     position: 'absolute',
                     bottom: '5px',
                     left: '10%',
                     display: mod === 'edit' ? 'flex' : 'none',
                     width: '80%',
                     alignItems: 'center'
                  }}
               >
                  <Typography width={80} variant="subtitle2">點位尺寸</Typography>
                  <Slider
                     value={sliderValue}
                     onChange={handleSizeChange}
                     size='small'
                  />
               </Box>

               {/*-----有區域檔案時的svg畫面-----*/}
               <svg
                  ref={svgRef}
                  width={svgWidth}
                  height={svgHeight}
                  onClick={(event) => handleSvgClick(event, nowFloorData.Name)}
                  onMouseUp={handleChargerMouseUp}
                  onMouseMove={handleSvgMouseMove}
                  onMouseLeave={handleChargerMouseUp}
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox={`${svgViewBoxValue.minX} ${svgViewBoxValue.minY} ${svgViewBoxValue.width} ${svgViewBoxValue.height}`}
                  style={{ marginTop: 10 }}
               >
                  {/*-----背景圖片-----*/}
                  {nowFloorData.BgPicture &&
                     <image
                        href={`/static/${encodeURIComponent(nowFloorData.BgPicture)}`}
                        width={svgWidth}
                        height={svgHeight}
                        style={{
                           filter: theme.palette.mode === 'dark' ? 'Brightness(60%)' : 'Brightness(100%)',
                           opacity: 0.9
                        }}
                     />
                  }

                  {/*-----網格-----*/}
                  <SvgBoxGrid gridWidth={gridWidth} />

                  {/*-----濾鏡-----*/}
                  {(mod === 'addTwo' || mod === 'addSingle') &&
                     <g>
                        <Rect
                           x={0}
                           y={0}
                           width={'100%'}
                           height={'100%'}
                           strokeWidth={0}
                           opacity={0.1}
                           fill={theme.palette.mode === 'dark' ? 'rgba(255,255,255,1)' : 'rgba(150,150,150,1)'}
                           sx={{
                              cursor: 'none'
                           }}
                        />
                        <Circle
                           cx={mousePosition.x}
                           cy={mousePosition.y}
                           r={12}
                           fill={theme.palette.success.light}
                           strokeWidth={0}
                           sx={{
                              cursor: 'none'
                           }}
                        />
                     </g>
                  }
                  {mod === 'edit' &&
                     <Rect
                        x={0}
                        y={0}
                        width={'100%'}
                        height={'100%'}
                        strokeWidth={0}
                        opacity={0.1}
                        fill={theme.palette.mode === 'dark' ? 'rgba(255,255,255,1)' : 'rgba(150,150,150,1)'}
                        sx={{
                           cursor: isMove ? 'none' : ''
                        }}
                        onClick={() => setClickSvgCI('')}
                     />
                  }
                  {(mod === 'text' || mod === 'addText') &&
                     <Rect
                        x={0}
                        y={0}
                        width={'100%'}
                        height={'100%'}
                        strokeWidth={0}
                        opacity={0.1}
                        fill={theme.palette.mode === 'dark' ? 'rgba(255,255,255,1)' : 'rgba(150,150,150,1)'}
                        sx={{
                           cursor: mod === 'addText' ? 'text' : ''
                        }}
                        onClick={() => setSelectedText(null)}
                     />
                  }

                  {/*-----單槍充電樁-----*/}
                  {nowFloorData.Svg.singlePlugEV.length > 0 &&
                     nowFloorData.Svg.singlePlugEV.map((svgInfo, index) => (
                        <G
                           key={`第${index}點`}
                           id={svgInfo.chargerId}
                           onClick={(e) => handleClickSvgCharger(e, svgInfo.chargerId)}
                           transform={
                              `rotate(${svgInfo.rotate}, ${svgInfo.x}, ${svgInfo.y})
                              translate(${svgInfo.x}, ${svgInfo.y})
                              `
                           }
                           onMouseDown={handleChargerMouseDown}
                           onMouseUp={handleChargerMouseUp}
                           sx={{
                              cursor: mod === 'edit' ? isMove ? 'none' : 'grab' : 'pointer'
                           }}
                        >
                           <Tooltip title={chargerTooltip(svgInfo.chargerId)}>
                              <Circle
                                 strokeWidth={2}
                                 fill={determineSPCStatusColor(statusData, svgInfo.chargerId, theme)}
                                 fillOpacity={0.7}
                                 stroke={
                                    theme.palette.mode === 'dark' ? svgInfo.marking ? 'yellow' : theme.palette.primary.main :
                                       svgInfo.marking ? theme.palette.primary.main : theme.palette.info.dark
                                 }
                                 strokeDasharray={
                                    svgInfo.chargerId === clickSvgCI && mod === 'edit' ?
                                       '5.5' : '0'
                                 }
                                 r={svgInfo.size}
                                 sx={{
                                    animation: `${dash} 1.5s linear infinite`,
                                    ':hover': {
                                       fillOpacity: 0.5,
                                       strokeOpacity: 0.5,
                                    }
                                 }}
                              />
                           </Tooltip>
                        </G>
                     ))
                  }

                  {/*-----雙槍充電樁-----*/}
                  {nowFloorData.Svg.twoPlugEV.length > 0 &&
                     nowFloorData.Svg.twoPlugEV.map((svgInfo, index) => (
                        <G
                           key={`第${index}點`}
                           onClick={(e) => handleClickSvgCharger(e, svgInfo.chargerId)}
                           id={svgInfo.chargerId}
                           sx={{
                              cursor: mod === 'edit' ? isMove ? 'none' : 'grab' : 'pointer',
                              animation: `${dash} 1.5s linear infinite`,
                              ':hover': {
                                 fillOpacity: 0.5,
                                 strokeOpacity: 0.5,
                              }
                           }}
                           transform={
                              `rotate(${svgInfo.rotate}, ${svgInfo.x}, ${svgInfo.y})
                              translate(${svgInfo.x}, ${svgInfo.y})
                              `
                           }
                           onMouseDown={handleChargerMouseDown}
                           onMouseUp={handleChargerMouseUp}
                        >
                           <Tooltip title={chargerTooltip(svgInfo.chargerId)}>
                              <G
                                 strokeDasharray={
                                    svgInfo.chargerId === clickSvgCI && mod === 'edit' ?
                                       '5.5' : '0'
                                 }
                                 stroke={
                                    theme.palette.mode === 'dark' ? svgInfo.marking ? 'yellow' : theme.palette.primary.main :
                                       svgInfo.marking ? theme.palette.primary.main : theme.palette.info.dark
                                 }
                              >
                                 <path
                                    strokeWidth={2}
                                    fill={determineTPCStatusColorC1(statusData, svgInfo.chargerId, theme)}
                                    fillOpacity={0.7}
                                    d={`M -${svgInfo.size}, 0 A ${svgInfo.size} ,${svgInfo.size} 0 0 1 ${svgInfo.size}, 0`}
                                 />
                                 <Line
                                    x1={-(svgInfo.size - 2)}
                                    x2={svgInfo.size - 2}
                                    y1={0}
                                    y2={0}
                                    strokeWidth={1}
                                 />
                                 <path
                                    strokeWidth={2}
                                    fill={determineTPCStatusColorC2(statusData, svgInfo.chargerId, theme)}
                                    fillOpacity={0.7}
                                    d={`M -${svgInfo.size}, 0 A ${svgInfo.size} ,${svgInfo.size} 0 0 0 ${svgInfo.size}, 0`}
                                 />
                              </G>
                           </Tooltip>
                        </G>
                     ))
                  }

                  {/*-----文字-----*/}
                  {nowFloorData.Svg.text.length > 0 &&
                     nowFloorData.Svg.text.map((svgInfo, index) => (
                        <G
                           key={`第${index}個字`}
                           transform={`translate(${svgInfo.x}, ${svgInfo.y})`}
                           onClick={() => { if(mod === 'text') {setSelectedText(index)}}}
                        >
                           <Rect
                              x={0}
                              y={0}
                              width={svgInfo.content.length * 20}
                              height={20}
                              strokeWidth={1}
                              stroke={theme.palette.primary.main}
                              fill="transparent"
                              display={selectedText === index ? 'block' : 'none'}
                           >
                           </Rect>
                           <Rect
                              x={0}
                              y={0}
                              width={svgInfo.content.length * 20}
                              height={20}
                              stroke='none'
                              fill={
                                 theme.palette.mode === 'dark' ?
                                 'rgba(30,30,30,0.5)' : 'rgba(255,255,255,0.5)'
                              }
                           >
                           </Rect>
                           <Text
                              x={2}
                              y={3}
                              fill={
                                 theme.palette.mode === 'dark' ?
                                    theme.palette.secondary.main :
                                    theme.palette.secondary.dark
                              }
                              textAnchor='start'
                              dominantBaseline={'hanging'}
                              sx={{ fontSize: 20 }}
                           >
                              {svgInfo.content}
                           </Text>
                        </G>
                     ))}
               </svg>
               {(mod === 'addText' && textFieldPosition) &&
                  <TextField
                     variant='standard'
                     autoComplete="off"
                     autoFocus
                     size="small"
                     onKeyDown={handleAddText}
                     sx={{
                        position: 'absolute',
                        top: textFieldPosition.y + 50,
                        left: textFieldPosition.x,
                        width: 100
                     }}
                  />
               }
            </Paper>
            :
            <Paper sx={{ width: '100%', height: '100%' }}>
               <Button startIcon={<AddOutlined />} onClick={() => setIsAddFloor(true)}>新增區域</Button>
            </Paper>
         }
         {/*-----點位詳細資訊-----*/}
         <MonitorPageAddFloorDialog
            open={isAddFloor}
            handleClose={handleCloseAddFloorDialog}
            handleSetSelectedFloor={handleSetSelectedFloor}
         />
         <MonitorPageDeleteFloorDialog
            open={isDeleteFloor}
            handleClose={handleCloseDeleteDialog}
            handleSave={handleDeleteFloor}
         />
         <ChargerSvgInfoMenu
            anchorEl={anchorEl}
            open={menuOpen}
            handleClose={handleMenuClose}
            chargerId={clickSvgCI}
         />
      </>
   );
}
