import { createSlice } from '@reduxjs/toolkit';

// Small persisted UI preferences (not server data).
const uiSlice = createSlice({
  name: 'ui',
  initialState: { compactCards: false },
  reducers: {
    toggleCompactCards(state) {
      state.compactCards = !state.compactCards;
    },
  },
});

export const { toggleCompactCards } = uiSlice.actions;
export default uiSlice.reducer;
