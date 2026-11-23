import { Container, Box } from "@mui/material";

export default function NofoundPage () {
   return (
      <Container>
         <Box mt={15}>
            Error 404
         </Box>
         <Box mt={5} >
            Opps!<br />
            This page is not exist.......
         </Box>
      </Container>
   );
};