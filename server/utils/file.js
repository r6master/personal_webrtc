var path = require('path');
const fs = require("fs");

function checkDir(targetDir, callback) {
    let targetPath = __dirname + `/../${process.env.LEARN_PATH}/${targetDir}`

    fs.access(targetPath, function(error) {
        if (error) {
          console.log("Directory does not exist.")
          callback(false, error.message)
        } else {
          console.log("Directory exists.")
          callback(true, null)
        }
    })
}

function removeDir(targetDir) {
    let targetPath = __dirname + `/../${process.env.LEARN_PATH}/${targetDir}`

    // delete directory recursively
    try {
        rmdir(targetPath)
        return true
    } catch (error) {
        
        if (error.code == 'ENOENT') {
            console.log(`${console.code}: dir already exists, don't need to delete`)
            return true
        } else {
            console.log(error.message)
            return false
        }
        
    }
}

function createDir(targetDir, callback) {
    let targetPath = __dirname + `/../${process.env.LEARN_PATH}`

    if (!fs.existsSync(targetPath)) {
        fs.mkdir(targetPath, function(error) {
            if (error) {
                console.log(error.message)
                callback(false, error.message)
            } else {
                console.log(`directory successfully created : ${targetDir}`)
                callback(true, null)
            }
        })
    } else {
        console.log('directory already exists')
        callback(true, null)
    }
}

var rmdir = function(dir) {
	var list = fs.readdirSync(dir);
	for(var i = 0; i < list.length; i++) {
		var filename = path.join(dir, list[i]);
		var stat = fs.statSync(filename);
		
		if(filename == "." || filename == "..") {
			// pass these files
		} else if(stat.isDirectory()) {
			// rmdir recursively
			rmdir(filename);
		} else {
			// rm fiilename
			fs.unlinkSync(filename);
		}
	}
	fs.rmdirSync(dir);
};

module.exports = {
    checkDir,
    removeDir,
    createDir
}
