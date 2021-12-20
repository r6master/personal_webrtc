import { CardContent, styled } from "@mui/material";

export const CardContentNoPadding = styled(CardContent)(`
  padding: 2px 2px 0px 2px;
  // max-height: 400px;
  height:13%
  // min-height:100px;
  border: 1px solid black;
  &:last-child {
    padding-bottom: 0px;
  };
`);

export const videoGrid = {
width:"40%",
height:"50%",
}

export const videoCard = {
  width:"100%", 
  height:"95%"
}
export const video = {
  backgroundColor:"rgba(0,0,0,.8)", 
  height:'87%',
}

export const message = {
  height:'15%'
}