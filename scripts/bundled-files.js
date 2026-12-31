// Disisipkan di awal webr-worker.js oleh build.mjs: menjawab permintaan
// sinkron untuk berkas yang sudah dibundel dari memori.
{
  const bundle = __BUNDLE__;
  const Native = self.XMLHttpRequest;
  self.XMLHttpRequest = class extends Native {
    open(method, url, ...rest) {
      const name = Object.keys(bundle).find((file) => String(url).split('?')[0].endsWith(`/webr/${file}`));
      if (!name) return super.open(method, url, ...rest);
      this.bundled = Uint8Array.from(atob(bundle[name]), (c) => c.charCodeAt(0));
      return undefined;
    }

    send(body) {
      if (!this.bundled) return super.send(body);
      this.onload?.();
      return undefined;
    }

    set responseType(type) { if (this.bundled) this.type = type; else super.responseType = type; }

    get responseType() { return this.bundled ? this.type ?? '' : super.responseType; }

    get status() { return this.bundled ? 200 : super.status; }

    get response() {
      if (!this.bundled) return super.response;
      if (this.type === 'arraybuffer') return this.bundled.buffer;
      const text = new TextDecoder().decode(this.bundled);
      return this.type === 'json' ? JSON.parse(text) : text;
    }

    get responseText() { return this.bundled ? new TextDecoder().decode(this.bundled) : super.responseText; }

    getResponseHeader(name) {
      if (!this.bundled) return super.getResponseHeader(name);
      return name.toLowerCase() === 'content-length' ? String(this.bundled.length) : null;
    }

    setRequestHeader(...header) { if (!this.bundled) super.setRequestHeader(...header); }

    overrideMimeType(type) { if (!this.bundled) super.overrideMimeType(type); }
  };
}
