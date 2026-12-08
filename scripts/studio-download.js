const fs = require('node:fs');
const path = require('node:path');

hexo.extend.helper.register('studioVoicebankDownload', function (version) {
  if (version.download_url) return { url: version.download_url, local: false };

  const file = 'studio/downloads/' + version.file;
  if (fs.existsSync(path.join(hexo.source_dir, file))) {
    return { url: this.url_for('/' + file), local: true };
  }
  return null;
});
