# Sidik md5 keluaran PLS. Bandingkan dua versi di mesin yang sama; sidik di
# angka-pls-0.4.txt dibuat dengan R 4.3.3 di Linux dan dapat berbeda di mesin lain.
suppressMessages(pkgload::load_all(".",quiet=TRUE)); library(tools)
d<-seminr::corp_rep_data; d[d==-99]<-NA; b<-function(a,n)paste0(a,"_",1:n); k<-function(n,i,m="reflective")list(name=n,mode=m,indicators=i)
C<-list(k("QUAL",b("qual",8),"formative"),k("PERF",b("perf",5),"formative"),k("COMP",b("comp",3)),k("LIKE",b("like",3)),k("CUSA","cusa"),k("CUSL",b("cusl",3)))
P<-list(c("QUAL","COMP"),c("PERF","COMP"),c("QUAL","LIKE"),c("PERF","LIKE"),c("COMP","CUSA"),c("LIKE","CUSA"),c("COMP","CUSL"),c("LIKE","CUSL"),c("CUSA","CUSL"))
m<-pls_model(C,P); mi<-pls_model(C,P,list(c("CUSA","LIKE","CUSL")))
mh<-pls_model(c(C,list(list(name="REP",mode="reflective",components=c("COMP","LIKE")))),list(c("QUAL","REP"),c("PERF","REP"),c("REP","CUSA"),c("REP","CUSL"),c("CUSA","CUSL")))
mr<-pls_model(C[3:6],P[5:9]); g<-list(name="s",values=d$servicetype,first="1",second="2")
S<-function(...)utils::modifyList(list(bootstrap=300,seed=7,ipma="1-7"),list(...))
runs<-list(a=list(m,S(),g),b=list(mi,S(ipma="none"),NULL),c=list(mh,S(scheme="factor"),NULL),d=list(mr,S(consistent=TRUE,ipma="none"),g),e=list(m,S(missing="casewise",scheme="centroid",ipma="data"),NULL))
for(l in c("en","id")){set_language(l); for(n in names(runs)){r<-runs[[n]];o<-run_analysis(d,r[[1]],r[[2]],group=r[[3]]);o$settings<-o$version<-NULL;f<-tempfile();writeLines(to_json(list(unclass(rapply(o,function(x)if(is.factor(x))as.character(x)else x,how="replace")))),f);cat(l,n,md5sum(f),file.size(f),"\n")}}
