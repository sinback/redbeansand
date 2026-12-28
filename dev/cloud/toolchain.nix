# Everything the app needs to build, test and render headlessly, installed by
# dev/cloud-setup. nixpkgs provides prebuilt GTK, GJS, khal and fonts; AGS v3
# and Astal aren't in it, so those two are compiled here. No derivation
# touches the network: dev/cloud-setup downloads and checks the sources first.
{ nixpkgs, sources }:
let
  pkgs = import nixpkgs { config = { }; overlays = [ ]; };
  inherit (pkgs) lib stdenv;

  astalModule = name: dir: buildInputs: stdenv.mkDerivation {
    pname = "astal-${name}";
    version = "4-c1d0713";
    src = sources + "/astal/lib";
    # gir.py is a symlink to lib/gir.py upstream; the download has plain files.
    # HOME: unsandboxed Nix refuses to go on if a build creates the default one.
    postPatch = "export HOME=$TMPDIR; cp gir.py ${dir}/gir.py; cd ${dir}";
    nativeBuildInputs = with pkgs; [
      meson ninja pkg-config vala gobject-introspection python3 wayland-scanner
    ];
    propagatedBuildInputs = [ pkgs.glib ] ++ buildInputs;
  };
  astalIo = astalModule "io" "astal/io" [ ];
  astal4 = astalModule "gtk4" "astal/gtk4" [ astalIo pkgs.gtk4 pkgs.gtk4-layer-shell pkgs.wayland ];

  ags = pkgs.buildGoModule {
    pname = "ags";
    version = "3.1.2";
    src = sources + "/ags";
    modRoot = "cli";
    postPatch = "export HOME=$TMPDIR";
    vendorHash = null; # vendored by dev/cloud-setup, checked against go.sum
    env.CGO_ENABLED = 0;
    ldflags = [
      "-X main.gtk4LayerShell=${lib.getLib pkgs.gtk4-layer-shell}/lib/libgtk4-layer-shell.so"
      "-X main.agsJsPackage=${placeholder "out"}/share/ags/js"
      "-X main.gjs=${pkgs.gjs}/bin/gjs"
      "-X main.bash=${pkgs.bash}/bin/bash"
      "-X main.cat=${pkgs.coreutils}/bin/cat"
      "-X main.base64=${pkgs.coreutils}/bin/base64"
    ];
    postInstall = ''
      mkdir -p $out/share/ags/js/node_modules
      cp -r ../package.json ../lib $out/share/ags/js/
      cp -r ../gnim $out/share/ags/js/node_modules/gnim
    '';
  };

  # Built from the PyPI sdist dev/cloud-setup downloads. Its tests aren't ours to run.
  glances = pkgs.glances.overridePythonAttrs {
    version = "5.0.1";
    src = sources + "/glances.tar.gz";
    doCheck = false;
  };

  typelibs = with pkgs; [
    astalIo astal4 vte-gtk4 gtk4 gtk4-layer-shell glib gobject-introspection-unwrapped
    pango gdk-pixbuf graphene harfbuzz
  ];
  fonts = pkgs.makeFontsConf {
    fontDirectories = with pkgs; [ adwaita-fonts nerd-fonts._3270 dejavu_fonts ];
  };
  tools = pkgs.buildEnv {
    name = "redbeansand-tools";
    paths = [ ags pkgs.gjs pkgs.khal pkgs.dbus pkgs.gtk4 pkgs.libnotify glances ];
    pathsToLink = [ "/bin" ];
  };
in
pkgs.writeTextDir "env.sh" ''
  export PATH="${tools}/bin:$PATH"
  export GI_TYPELIB_PATH="${lib.concatMapStringsSep ":" (p: "${lib.getLib p}/lib/girepository-1.0") typelibs}"
  export XDG_DATA_DIRS="${pkgs.adwaita-icon-theme}/share:${pkgs.gtk4}/share/gsettings-schemas/${pkgs.gtk4.name}:''${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"
  export FONTCONFIG_FILE="${fonts}"
''
