-- Blok ::: {.algoritma #algo-x judul="..."} diberi nomor otomatis dan kotak; rujukan [Algoritma](#algo-x) menjadi "Algoritma n".
local nomor, n = {}, 0
local function kumpulkan(d)
  if d.classes:includes('algoritma') then n = n + 1; nomor['#' .. d.identifier] = n end
end
local function kotak(d)
  if not d.classes:includes('algoritma') then return nil end
  local judul = 'Algoritma ' .. nomor['#' .. d.identifier] .. '. ' .. (d.attributes.judul or '')
  if FORMAT:match('latex') then
    local isi = pandoc.Blocks{pandoc.RawBlock('latex', '\\begin{algoritma}{' .. judul:gsub('([&%%#_])', '\\%1') .. '}{' .. d.identifier .. '}')}
    isi:extend(d.content); isi:insert(pandoc.RawBlock('latex', '\\end{algoritma}'))
    return isi
  end
  local isi = pandoc.Blocks{pandoc.Para{pandoc.Span({pandoc.Strong(judul)}, pandoc.Attr(d.identifier))}}
  isi:extend(d.content)
  local t = pandoc.utils.from_simple_table(pandoc.SimpleTable({}, {pandoc.AlignLeft}, {1}, {{}}, {{isi}}))
  return {t, pandoc.Para{}}
end
local function rujuk(l)
  if nomor[l.target] then
    if FORMAT:match('latex') then return pandoc.RawInline('latex', '\\hyperref[' .. l.target:sub(2) .. ']{Algoritma~' .. nomor[l.target] .. '}') end
    return pandoc.Link('Algoritma ' .. nomor[l.target], l.target)
  end
end

-- PDF: tabel pendek tidak dipenggal, dan judul tidak tertinggal di kaki halaman.
local function tinggi(t)
  local lebar, n = #t.colspecs, 0
  local function baris(b)
    local paling = 1
    for _, c in ipairs(b.cells) do paling = math.max(paling, math.ceil(#pandoc.utils.stringify(c.contents) * lebar / 95)) end
    n = n + paling
  end
  for _, b in ipairs(t.bodies) do for _, r in ipairs(b.body) do baris(r) end end
  return n + 5
end
local function ruang(n) return pandoc.RawBlock('latex', '\\needspace{' .. n .. '\\baselineskip}') end
local function jaga(blok)
  if not FORMAT:match('latex') then return nil end
  local hasil = pandoc.Blocks{}
  for _, b in ipairs(blok) do
    local t = nil
    if b.t == 'Table' then t = b
    elseif b.t == 'Div' and b.identifier:match('^tbl%-') then b:walk{Table = function(x) t = x end} end
    if t then local n = tinggi(t); if n <= 42 then hasil:insert(ruang(n)) end
    elseif b.t == 'RawBlock' and b.text:match('^%s*\\needspace') and #hasil > 0 and hasil[#hasil].t == 'Header' then
      local h = hasil:remove(#hasil); hasil:insert(b); hasil:insert(h); goto lanjut
    end
    hasil:insert(b)
    ::lanjut::
  end
  return hasil
end
return {{Blocks = jaga}, {Div = kumpulkan}, {Div = kotak}, {Link = rujuk}}
