export function formatChargerMode (mode:string) {
   const modeList = mode.split(':');
   const modeType = modeList[0];
   const modePrice = modeList[1];
   if (modeType === 'power') {
      if (modePrice === 'tou') {
         return '電量計費: 時間電價'
      } else {
         return `電量計費: ${modePrice}`
      }
   }
   if (modeType === 'once') {
      return `單次計費: ${modePrice}`
   }
   if (modeType === 'time') {
      return `時間計費: ${modePrice}`
   }
   return '....'
  };
