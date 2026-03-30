import React, {useState, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  StatusBar,
  Dimensions,
  Animated,
  Share,
} from 'react-native';
import {launchImageLibrary, launchCamera} from 'react-native-image-picker';
import RNFS from 'react-native-fs';


const {width} = Dimensions.get('window');

type StyleResult = {
  status: 'idle' | 'loading' | 'success' | 'error';
  uri?: string;
};

type StyleItem = {
  id: string;
  label: string;
  icon: string;
  prompt: string;
};

const STYLES: StyleItem[] = [
  {id: 'cartoon', label: 'Cartoon', icon: '🎨', prompt: 'cartoon style illustration, vibrant colors'},
  {id: 'flat',    label: 'Flat',    icon: '📐', prompt: 'flat illustration minimal style, clean lines'},
  {id: 'anime',   label: 'Anime',   icon: '⛩️', prompt: 'anime style drawing, Japanese animation'},
  {id: 'pixel',   label: 'Pixel',   icon: '👾', prompt: 'pixel art style 16bit retro game'},
  {id: 'sketch',  label: 'Sketch',  icon: '✏️', prompt: 'pencil sketch outline drawing, hand drawn'},
];

const MAX_SIZE = 10 * 1024 * 1024;

const validateImage = (asset: any): string | null => {
  if (!asset) return 'No image selected';
  if (asset.fileSize && asset.fileSize > MAX_SIZE) return 'Image too large. Max 10MB';
  const valid = ['image/jpeg', 'image/png', 'image/heic'];
  if (asset.type && !valid.includes(asset.type)) return 'Use JPG, PNG or HEIC only';
  return null;
};

export default function App() {
  const [image, setImage]               = useState<any>(null);
  const [results, setResults]           = useState<{[k: string]: StyleResult}>({});
  const [selectedStyle, setSelected]    = useState<string>('cartoon');
  const [activeTab, setActiveTab]       = useState<string>('create');
  const [uploadState, setUploadState]   = useState<'idle' | 'uploading' | 'ready'>('idle');

  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  const animateIn = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {toValue: 1, duration: 400, useNativeDriver: true}),
      Animated.spring(scaleAnim, {toValue: 1, friction: 6, useNativeDriver: true}),
    ]).start();
  };

  const handleAsset = (asset: any) => {
    const err = validateImage(asset);
    if (err) { Alert.alert('Invalid Image', err); return; }
    setUploadState('uploading');
    setTimeout(() => {
      setImage(asset);
      setResults({});
      setUploadState('ready');
      animateIn();
    }, 600);
  };

  const pickGallery = () =>
    launchImageLibrary(
      {mediaType: 'photo' as const, includeBase64: true, maxWidth: 1024, maxHeight: 1024, quality: 0.8},
      r => { if (!r.didCancel) handleAsset(r.assets?.[0]); },
    );

  const pickCamera = () =>
    launchCamera(
      {mediaType: 'photo' as const, includeBase64: true, maxWidth: 1024, maxHeight: 1024, quality: 0.8},
      r => { if (!r.didCancel) handleAsset(r.assets?.[0]); },
    );

  const handleUpload = () =>
    Alert.alert('Select Image', 'Choose source', [
      {text: '📷 Camera',  onPress: pickCamera},
      {text: '🖼️ Gallery', onPress: pickGallery},
      {text: 'Cancel', style: 'cancel'},
    ]);

  const generateClipart = async (style: StyleItem) => {
    if (!image) { Alert.alert('Upload an image first!'); return; }
    setSelected(style.id);
    setResults(prev => ({...prev, [style.id]: {status: 'loading'}}));

   try {
      const res = await fetch('http://10.0.2.2:3000/generate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          prompt: style.prompt,
          image: `data:image/jpeg;base64,${image.base64}`,
          strength: 0.8,
        }),
      });
      if (!res.ok) throw new Error('API failed');
      const data = await res.json();
      if (data.url) {
        setResults(prev => ({...prev, [style.id]: {status: 'success', uri: data.url}}));
      } else {
        throw new Error('No result');
      }
    } catch {
      setResults(prev => ({...prev, [style.id]: {status: 'error'}}));
    }
  };

  const generateAll = () => {
    if (!image) { Alert.alert('Upload an image first!'); return; }
    STYLES.forEach(s => generateClipart(s));
  };

  const downloadImage = async (uri: string, styleId: string) => {
    try {
      const path = `${RNFS.PicturesDirectoryPath}/clipart_${styleId}_${Date.now()}.jpg`;
      await RNFS.downloadFile({fromUrl: uri, toFile: path}).promise;
      Alert.alert('✅ Saved!', 'Image saved to gallery');
    } catch {
      Alert.alert('Error', 'Could not save image');
    }
  };

  const shareImage = async (uri: string) => {
    try {
      await Share.share({message: 'Check out my AI Clipart! 🎨', url: uri});
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  return (
    <SafeAreaView style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0e0e0e" />

      {/* TOP BAR */}
      <View style={s.topBar}>
        <Text style={s.appName}>NeonAtelier</Text>
        <View style={s.avatar}><Text style={s.avatarText}>AI</Text></View>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* HERO */}
        <View style={s.hero}>
          <Text style={s.heroTitle}>Create <Text style={s.heroHL}>Magic</Text> Clipart.</Text>
          <Text style={s.heroSub}>Transform your photo into premium AI art instantly.</Text>
        </View>

        {/* UPLOAD */}
        <TouchableOpacity style={s.uploadArea} onPress={handleUpload} activeOpacity={0.8}>
          {uploadState === 'uploading' ? (
            <View style={s.uploadInner}>
              <ActivityIndicator color="#ba9eff" size="large" />
              <Text style={s.uploadingTxt}>Uploading...</Text>
            </View>
          ) : image ? (
            <Animated.View style={{opacity: fadeAnim, transform: [{scale: scaleAnim}], flex: 1}}>
              <Image source={{uri: image.uri}} style={s.uploadedImg} />
              <View style={s.changeBanner}>
                <Text style={s.changeTxt}>Tap to change photo</Text>
              </View>
            </Animated.View>
          ) : (
            <View style={s.uploadInner}>
              <View style={s.uploadIconBox}><Text style={{fontSize: 28}}>☁️</Text></View>
              <Text style={s.uploadTitle}>Drop your image here</Text>
              <Text style={s.uploadHint}>PNG, JPG or HEIC · max 10MB</Text>
              <View style={s.uploadBtnRow}>
                <TouchableOpacity style={s.btnPurple} onPress={pickCamera}>
                  <Text style={s.btnPurpleTxt}>📷 Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.btnOutline} onPress={pickGallery}>
                  <Text style={s.btnOutlineTxt}>🖼️ Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </TouchableOpacity>

        {/* GENERATE ALL */}
        {image && (
          <TouchableOpacity style={s.genAllBtn} onPress={generateAll}>
            <Text style={s.genAllTxt}>⚡ Generate All 5 Styles at Once</Text>
          </TouchableOpacity>
        )}

        {/* STYLE PILLS */}
        <View style={s.secHeader}>
          <Text style={s.secLabel}>ARTISTIC STYLE</Text>
          <Text style={s.secBadge}>Tap to generate</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          style={s.stylesRow} contentContainerStyle={{paddingHorizontal: 20}}>
          {STYLES.map(style => {
            const r = results[style.id];
            return (
              <TouchableOpacity key={style.id}
                style={[s.styleCard, selectedStyle === style.id && s.styleCardOn]}
                onPress={() => generateClipart(style)} activeOpacity={0.7}>
                <View style={[s.styleIconBox, selectedStyle === style.id && s.styleIconOn]}>
                  {r?.status === 'loading' ? <ActivityIndicator color="#ba9eff" size="small" />
                   : r?.status === 'success' ? <Text style={{fontSize: 22}}>✅</Text>
                   : r?.status === 'error'   ? <Text style={{fontSize: 22}}>❌</Text>
                   : <Text style={{fontSize: 22}}>{style.icon}</Text>}
                </View>
                <Text style={[s.styleLabel, selectedStyle === style.id && s.styleLabelOn]}>
                  {style.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* RESULTS */}
        {Object.keys(results).length > 0 && (
          <View style={s.resultsWrap}>
            <View style={s.secHeader}>
              <Text style={s.secLabel}>YOUR CREATIONS</Text>
            </View>
            <View style={s.grid}>
              {STYLES.map(style => {
                const r = results[style.id];
                if (!r) return null;

                if (r.status === 'loading') return (
                  <View key={style.id} style={s.card}>
                    <View style={s.skeleton}>
                      <ActivityIndicator color="#ba9eff" />
                      <Text style={s.skelTxt}>Generating {style.label}…</Text>
                    </View>
                  </View>
                );

                if (r.status === 'error') return (
                  <View key={style.id} style={[s.card, s.errorCard]}>
                    <Text style={{fontSize: 28}}>⚠️</Text>
                    <Text style={s.errorTxt}>Failed</Text>
                    <TouchableOpacity style={s.retryBtn} onPress={() => generateClipart(style)}>
                      <Text style={s.retryTxt}>Retry</Text>
                    </TouchableOpacity>
                  </View>
                );

                if (r.status === 'success' && r.uri) return (
                  <View key={style.id} style={s.card}>
                    <Image source={{uri: r.uri}} style={s.cardImg} />
                    <View style={s.cardOverlay}>
                      <Text style={s.cardLabel}>{style.label}</Text>
                      <View style={{flexDirection: 'row', gap: 6}}>
                        <TouchableOpacity style={s.actBtn} onPress={() => downloadImage(r.uri!, style.id)}>
                          <Text>⬇️</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={s.actBtn} onPress={() => shareImage(r.uri!)}>
                          <Text>↗️</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
                return null;
              })}
            </View>
          </View>
        )}

        <View style={{height: 120}} />
      </ScrollView>

      {/* BOTTOM NAV */}
      <View style={s.bottomNav}>
        {[{id:'create',icon:'✨'},{id:'gallery',icon:'🖼️'},{id:'palette',icon:'🎨'},{id:'settings',icon:'⚙️'}]
          .map(tab => (
            <TouchableOpacity key={tab.id}
              style={[s.navItem, activeTab === tab.id && s.navItemOn]}
              onPress={() => setActiveTab(tab.id)}>
              <Text style={{fontSize: 22}}>{tab.icon}</Text>
            </TouchableOpacity>
          ))}
      </View>

      {/* FAB */}
      <TouchableOpacity style={s.fab} onPress={handleUpload}>
        <Text style={s.fabTxt}>+</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: {flex:1, backgroundColor:'#0e0e0e'},
  scroll: {paddingTop: 80},

  topBar: {
    position:'absolute', top:44, left:0, right:0, zIndex:50,
    flexDirection:'row', alignItems:'center', justifyContent:'space-between',
    paddingHorizontal:24, paddingVertical:12,
    backgroundColor:'rgba(14,14,14,0.9)',
  },
  appName: {fontSize:20, fontWeight:'800', color:'#ba9eff', letterSpacing:-0.5},
  avatar: {width:32, height:32, borderRadius:16, backgroundColor:'#2d1f4e',
    borderWidth:1, borderColor:'rgba(186,158,255,0.3)', alignItems:'center', justifyContent:'center'},
  avatarText: {color:'#ba9eff', fontWeight:'bold', fontSize:11},

  hero: {paddingHorizontal:20, marginBottom:24},
  heroTitle: {fontSize:34, fontWeight:'800', color:'#fff', letterSpacing:-1, lineHeight:40},
  heroHL: {color:'#ba9eff', fontStyle:'italic'},
  heroSub: {fontSize:13, color:'#adaaaa', marginTop:8},

  uploadArea: {
    marginHorizontal:20, height:220, borderRadius:16,
    backgroundColor:'rgba(19,19,19,0.5)',
    borderWidth:2, borderColor:'rgba(186,158,255,0.3)', borderStyle:'dashed',
    overflow:'hidden', marginBottom:16,
  },
  uploadInner: {flex:1, alignItems:'center', justifyContent:'center', padding:20},
  uploadIconBox: {width:56, height:56, borderRadius:14,
    backgroundColor:'rgba(186,158,255,0.1)', alignItems:'center', justifyContent:'center', marginBottom:12},
  uploadTitle: {fontSize:16, fontWeight:'700', color:'#fff', marginBottom:4},
  uploadHint: {fontSize:12, color:'#adaaaa', marginBottom:16, textAlign:'center'},
  uploadBtnRow: {flexDirection:'row', gap:10},
  btnPurple: {backgroundColor:'#ba9eff', paddingHorizontal:20, paddingVertical:10, borderRadius:10},
  btnPurpleTxt: {color:'#000', fontWeight:'800', fontSize:13},
  btnOutline: {backgroundColor:'transparent', borderWidth:1.5, borderColor:'#ba9eff',
    paddingHorizontal:20, paddingVertical:10, borderRadius:10},
  btnOutlineTxt: {color:'#ba9eff', fontWeight:'700', fontSize:13},
  uploadedImg: {width:'100%', height:'100%'},
  uploadingTxt: {color:'#adaaaa', marginTop:12, fontSize:14},
  changeBanner: {position:'absolute', bottom:0, left:0, right:0,
    backgroundColor:'rgba(0,0,0,0.6)', padding:8, alignItems:'center'},
  changeTxt: {color:'#fff', fontSize:12, fontWeight:'600'},

  genAllBtn: {
    marginHorizontal:20, marginBottom:24,
    backgroundColor:'#7c3aed', padding:16, borderRadius:14, alignItems:'center',
    shadowColor:'#7c3aed', shadowOpacity:0.4, shadowRadius:12, elevation:6,
  },
  genAllTxt: {color:'#fff', fontWeight:'800', fontSize:15},

  secHeader: {flexDirection:'row', justifyContent:'space-between',
    alignItems:'center', marginBottom:14, paddingHorizontal:20},
  secLabel: {fontSize:11, fontWeight:'700', color:'rgba(173,170,170,0.7)', letterSpacing:2},
  secBadge: {fontSize:10, fontWeight:'700', color:'#ba9eff', letterSpacing:1},

  stylesRow: {marginBottom:28, marginHorizontal:-20},
  styleCard: {
    alignItems:'center', padding:14, borderRadius:16,
    backgroundColor:'rgba(38,38,38,0.6)',
    borderWidth:1, borderColor:'rgba(255,255,255,0.05)', marginRight:12, minWidth:76,
  },
  styleCardOn: {backgroundColor:'rgba(186,158,255,0.1)', borderColor:'#ba9eff',
    shadowColor:'#ba9eff', shadowOpacity:0.3, shadowRadius:10, elevation:5},
  styleIconBox: {width:48, height:48, borderRadius:12, backgroundColor:'#262626',
    alignItems:'center', justifyContent:'center', marginBottom:8},
  styleIconOn: {backgroundColor:'rgba(186,158,255,0.2)'},
  styleLabel: {fontSize:11, fontWeight:'600', color:'#adaaaa'},
  styleLabelOn: {color:'#ba9eff', fontWeight:'700'},

  resultsWrap: {paddingHorizontal:20, marginBottom:20},
  grid: {flexDirection:'row', flexWrap:'wrap', gap:12},
  card: {width:(width-52)/2, aspectRatio:1, borderRadius:16, overflow:'hidden', backgroundColor:'#1a1a1a'},
  cardImg: {width:'100%', height:'100%'},
  cardOverlay: {
    position:'absolute', bottom:0, left:0, right:0,
    backgroundColor:'rgba(0,0,0,0.7)', padding:8,
    flexDirection:'row', justifyContent:'space-between', alignItems:'center',
  },
  cardLabel: {fontSize:10, fontWeight:'700', color:'#fff', letterSpacing:0.5},
  actBtn: {width:28, height:28, borderRadius:8,
    backgroundColor:'rgba(186,158,255,0.2)', alignItems:'center', justifyContent:'center'},

  skeleton: {flex:1, alignItems:'center', justifyContent:'center', backgroundColor:'#1e1e1e', gap:8},
  skelTxt: {color:'#adaaaa', fontSize:10, fontWeight:'600', textAlign:'center', paddingHorizontal:8},

  errorCard: {alignItems:'center', justifyContent:'center', gap:6},
  errorTxt: {color:'#ff6e84', fontSize:12, fontWeight:'700'},
  retryBtn: {backgroundColor:'rgba(255,110,132,0.15)',
    paddingHorizontal:14, paddingVertical:6, borderRadius:8,
    borderWidth:1, borderColor:'#ff6e84'},
  retryTxt: {color:'#ff6e84', fontSize:11, fontWeight:'700'},

  bottomNav: {
    position:'absolute', bottom:0, left:0, right:0,
    flexDirection:'row', justifyContent:'space-around', alignItems:'center',
    paddingBottom:24, paddingTop:12,
    backgroundColor:'rgba(26,26,26,0.95)',
    borderTopLeftRadius:28, borderTopRightRadius:28,
  },
  navItem: {padding:12, borderRadius:12},
  navItemOn: {backgroundColor:'rgba(186,158,255,0.15)'},

  fab: {
    position:'absolute', right:24, bottom:88,
    width:56, height:56, borderRadius:28, backgroundColor:'#ba9eff',
    alignItems:'center', justifyContent:'center',
    shadowColor:'#ba9eff', shadowOpacity:0.4, shadowRadius:15, elevation:10,
  },
  fabTxt: {fontSize:28, color:'#000', fontWeight:'300'},
});
