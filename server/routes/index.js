var express = require("express");
var router = express.Router();
const file = require("../utils/file");
var path = require("path");

/* GET home page. */
router.get("/", (req, res, next) => {
  res.sendFile(path.join(__dirname + "../../../client/view/index.html"));
});

router.get("/connect", (req, res, next) => {
  res.send("connect path");
});

// Space status list //
router.get("/api/space_list", (req, res) => {
  try {
    let spaceList = { ...spaces };
    const { space_id } = req.query;

    // search function
    if (space_id !== "") {
      for (const spaceID in spaceList) {
        if (!spaceID.toLowerCase().includes(space_id.toLowerCase())) {
          delete spaceList[spaceID];
        }
      }
    }

    res.status(200).send({
      is_success: true,
      spaceList,
    });
  } catch (error) {
    console.log(error);
    return res.status(200).send({
      is_success: false,
      message: error,
    });
  }
});

router.delete("/api/space", (req, res) => {
  try {
    const { space_id } = req.body;
    if (space_id) {
      for (const spaceID in spaces) {
        if (spaceID === space_id) {
          delete spaces[spaceID];
        }
      }
    }

    res.status(200).send({
      is_success: true,
      spaces,
    });
  } catch (error) {
    console.log(error);
    return res.status(200).send({
      is_success: false,
      message: error,
    });
  }
});

module.exports = router;
