extern "C"{
typedef void* P;
P cairo_image_surface_create_for_data(unsigned char*,int,int,int,int);P cairo_create(P);
void cairo_destroy(P);void cairo_surface_destroy(P);void cairo_surface_flush(P);
void cairo_save(P);void cairo_restore(P);void cairo_scale(P,double,double);void cairo_rotate(P,double);void cairo_translate(P,double,double);
void cairo_set_source_rgba(P,double,double,double,double);void cairo_paint(P);
void cairo_set_line_width(P,double);void cairo_set_line_cap(P,int);void cairo_set_line_join(P,int);
void cairo_move_to(P,double,double);void cairo_line_to(P,double,double);void cairo_curve_to(P,double,double,double,double,double,double);
void cairo_arc(P,double,double,double,double,double);void cairo_rectangle(P,double,double,double,double);
void cairo_close_path(P);void cairo_fill(P);void cairo_stroke(P);
void cairo_select_font_face(P,const char*,int,int);void cairo_set_font_size(P,double);void cairo_show_text(P,const char*);void cairo_text_extents(P,const char*,double*);
}
P ctx,surface;vector<unsigned> rgba;
void save(){cairo_save(ctx);}void back(){cairo_restore(ctx);}
void tr(double x,double y,double s=1,double a=0){cairo_translate(ctx,x,y);cairo_scale(ctx,s,s);cairo_rotate(ctx,a);}
void begin(){
rgba.assign(W*H,0);surface=cairo_image_surface_create_for_data((unsigned char*)rgba.data(),0,W,H,W*4);ctx=cairo_create(surface);tr(0,0,W/960.);cairo_set_line_join(ctx,1);cairo_set_line_cap(ctx,1);}
void end(){
cairo_surface_flush(surface);
#pragma omp parallel for
for(int i=0;i<H*W;i++){unsigned c=rgba[i];if(c)pix[i]=pix[i]*(1-(c>>24)/255.f)+C{float(c>>16&255),float(c>>8&255),float(c&255)}*(1/255.f);}
cairo_destroy(ctx);cairo_surface_destroy(surface);}
void color(C c,double a=1){cairo_set_source_rgba(ctx,c.r,c.g,c.b,a);}
void M(double x,double y){cairo_move_to(ctx,x,y);}void D(double x,double y){cairo_line_to(ctx,x,y);}
void Q(double x,double y,double a,double b,double h,double k){cairo_curve_to(ctx,x,y,a,b,h,k);}
void stroke(double w){cairo_set_line_width(ctx,w);cairo_stroke(ctx);}
void seg(double x,double y,double a,double b,double w=1){M(x,y);D(a,b);stroke(w);}
void fillp(){cairo_fill(ctx);}
void box(double x,double y,double w,double h,double pen=0){cairo_rectangle(ctx,x,y,w,h);if(pen)stroke(pen);else fillp();}
void circ(double x,double y,double r,double w=0,double a=0,double b=6.2831853){cairo_arc(ctx,x,y,r,a,b);if(w)stroke(w);else fillp();}
void ellipse(double x,double y,double r,double h,double w=0){save();tr(x,y);cairo_scale(ctx,1,h/r);cairo_arc(ctx,0,0,r,0,6.284);back();if(w)stroke(w);else fillp();}
void txt(double x,double y,double size,string text,int align=0,int weight=0,const char*font="DejaVu Sans Mono"){
cairo_select_font_face(ctx,font,0,weight);cairo_set_font_size(ctx,size);double b[6];cairo_text_extents(ctx,text.c_str(),b);M(x-(align==0?b[4]*.5:align<0?0:b[4]),y);cairo_show_text(ctx,text.c_str());}
