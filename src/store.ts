// src/store.ts
import { configureStore, createSlice } from '@reduxjs/toolkit';


const homeSlice = createSlice({
  name : "homeSlice",
  initialState : {
    settings : {},
    totals : {},
    rooms: [],
    therapists: [],
    //coreSettings: {}
  },
  reducers : {
    updateHomeSlice : (state, action) => {
      state.settings = action.payload.settings;
      state.totals = action.payload.totals;
      state.rooms = action.payload.rooms;
      state.therapists = action.payload.therapists;
      //state.coreSettings = action.payload.coreSettings;
    }
  }
})



// Configure store
const store = configureStore({
  reducer: {
    homeSlice: homeSlice.reducer,
  },
});

export const {updateHomeSlice} = homeSlice.actions

export default store;