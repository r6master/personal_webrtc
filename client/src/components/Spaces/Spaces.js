import {
  IconButton,
  Paper,
  Popover,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import "./Spaces.css";
import React from "react";

function Spaces(props) {
  const [spaceList, setSpaceList] = React.useState([]);
  const [keyword, setKeyword] = React.useState("");
  const [anchorEl, setAnchorEl] = React.useState(null);
  const open = Boolean(anchorEl);

  React.useEffect(() => {
    fetchSpaceList();
  }, []);

  React.useEffect(() => {
    console.log(spaceList);
  }, [spaceList]);

  const updateSpaceList = (spaceList) => {
    const spaceArray = [];
    for (const spaceID in spaceList) {
      for (const user in spaceList[spaceID]) {
        spaceArray.push({ spaceID, ...spaceList[spaceID][user] });
      }
    }
    setSpaceList(spaceArray);
  };

  const fetchSpaceList = () => {
    fetch(`/api/space_list?space_id=${keyword}`, {
      method: "GET",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.is_success) {
          updateSpaceList(data.spaceList);
        }
      });
  };

  const handDeleteSpace = (spaceID) => {
    fetch("/api/space", {
      headers: {
        "Content-Type": "application/json",
      },
      method: "DELETE",
      body: JSON.stringify({ space_id: spaceID }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.is_success) {
          handleClose();
          updateSpaceList(data.spaces);
        }
      });
  };

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleSearch = () => {
    fetchSpaceList();
  };

  const handleEnter = (e) => {
    if (e.key === "Enter") {
      fetchSpaceList();
    }
  };

  const handleKeyword = (event) => {
    setKeyword(event.target.value);
  };

  return (
    <main className="spaceStatusPage">
      <h1>Space Status</h1>
      <header className="tableHeader">
        <h4>{`Total space: ${spaceList.length}`}</h4>
        <div className="searchBox" onKeyDown={handleEnter}>
          <input
            type="text"
            placeholder="Enter space ID"
            value={keyword}
            onChange={handleKeyword}
          />
          <IconButton onClick={handleSearch}>
            <SearchIcon />
          </IconButton>
        </div>
      </header>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Space ID</TableCell>
              <TableCell>User ID</TableCell>
              <TableCell>Peer Connetion</TableCell>
              <TableCell>Data Channel</TableCell>
              <TableCell>Using TURN</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {spaceList.length > 0 &&
              spaceList.map((row) => {
                return (
                  <TableRow key={row.socket}>
                    <TableCell>{row.spaceID}</TableCell>
                    <TableCell>{row.socketID}</TableCell>
                    <TableCell>
                      {row.peerConnection ? "True" : "False"}
                    </TableCell>
                    <TableCell>{row.dataChannel ? "True" : "False"}</TableCell>
                    <TableCell>{row.usingTURN ? "True" : "False"}</TableCell>
                    <TableCell>
                      <IconButton onClick={handleClick}>
                        <MoreVertIcon />
                      </IconButton>
                      <Popover
                        open={open}
                        anchorEl={anchorEl}
                        onClose={handleClose}
                        anchorOrigin={{
                          vertical: "bottom",
                          horizontal: "right",
                        }}
                      >
                        <div className="optionBox">
                          <div
                            className="option"
                            onClick={() => handDeleteSpace(row.spaceID)}
                          >
                            Delete
                          </div>
                        </div>
                      </Popover>
                    </TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      </TableContainer>
    </main>
  );
}

export default Spaces;
