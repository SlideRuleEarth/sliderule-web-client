<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useReqParamsStore } from '@/stores/reqParamsStore'
import { useSlideruleDefaults } from '@/stores/defaultsStore'
import { useAuthStore } from '@/stores/authStore'
import { onMounted } from 'vue'
import { createLogger } from '@/utils/logger'

const logger = createLogger('SrGenUserPresets')

const reqParameterStore = useReqParamsStore()
const defaultsStore = useSlideruleDefaults()
const authStore = useAuthStore()
const selectedBox = ref<number | null>(null)

// Function to sync selectedBox with current API from store
const syncSelectedBoxFromStore = () => {
  const mission = reqParameterStore.getMissionValue()
  const api =
    mission === 'ICESat-2' ? reqParameterStore.getIceSat2API() : reqParameterStore.getGediAPI()

  logger.debug('Syncing selectedBox from store', { mission, api })

  // Map API to box ID
  if (mission === 'ICESat-2') {
    switch (api) {
      case 'atl03x-surface':
        selectedBox.value = 1 // ICESat-2 Surface Fitter
        break
      case 'atl06sp':
        selectedBox.value = 2 // ICESat-2 Land and Ice
        break
      case 'atl03x-phoreal':
        selectedBox.value = 3 // ICESat-2 Canopy Heights
        break
      case 'atl24x':
        selectedBox.value = 4 // ICESat-2 Coastal Bathymetry
        break
      case 'atl03x':
        selectedBox.value = 5 // ICESat-2 Geolocated Photons
        break
      case 'atl13x':
        selectedBox.value = 6 // ICESat-2 Inland Bodies of Water
        break
      default:
        selectedBox.value = null
    }
  } else if (mission === 'GEDI') {
    switch (api) {
      case 'gedi04ap':
        selectedBox.value = 7 // GEDI Biomass Density
        break
      case 'gedi02ap':
        selectedBox.value = 8 // GEDI Elevations and Canopies
        break
      case 'gedi01bp':
        selectedBox.value = 9 // GEDI Geolocated Waveforms
        break
      default:
        selectedBox.value = null
    }
  } else {
    selectedBox.value = null
  }

  logger.debug('Synced selectedBox', { selectedBox: selectedBox.value })
}

const boxes = computed(() => [
  {
    id: 1,
    name: 'ICESat-2 Surface Fitter',
    description: 'Fit surface to ATL03 photon cloud',
    image: '/SrGround.webp'
  },
  {
    id: 2,
    name: 'ICESat-2 Land and Ice',
    description: 'Subset ATL06 product',
    image: '/SrSeaIce.webp'
  },
  {
    id: 3,
    name: 'ICESat-2 Canopy Heights',
    description: 'PhoREAL metrics on ATL03 photon cloud',
    image: '/SrCanopy.webp'
  },
  {
    id: 4,
    name: 'ICESat-2 Coastal Bathymetry',
    description: 'Subset ATL24 product',
    image: '/SrOcean.webp'
  },
  {
    id: 5,
    name: 'ICESat-2 Geolocated Photons',
    description: 'Subset ATL03 photon cloud',
    image: '/SrNoise.webp'
  },
  {
    id: 6,
    name: 'ICESat-2 Inland Bodies of Water',
    description: 'Subset ATL13 product',
    image: '/SrInlandWater.webp'
  },
  {
    id: 7,
    name: 'GEDI Biomass Density',
    description: 'Subset L4A product',
    image: '/SrCanopy.webp'
  },
  {
    id: 8,
    name: 'GEDI Elevations and Canopies',
    description: 'Subset L2A product',
    image: '/SrCanopy.webp'
  },
  {
    id: 9,
    name: 'GEDI Geolocated Waveforms',
    description: 'Subset L1B product',
    image: '/SrNoise.webp'
  }
])

const selectBox = (boxId: number) => {
  if (!defaultsStore.fetched) return
  selectedBox.value = boxId
  const selectedBoxInfo = boxes.value.find((box) => box.id === boxId)
  if (!selectedBoxInfo) {
    logger.error('Unknown selection', { boxId })
    return
  }
  // initial setup
  let savedPoly = reqParameterStore.poly
  let savedConvexHull = reqParameterStore.convexHull
  reqParameterStore.reset()
  reqParameterStore.setUseSurfaceFitAlgorithm(false)
  reqParameterStore.setEnablePhoReal(false)

  if (selectedBoxInfo?.name) {
    logger.debug('Box selected', { name: selectedBoxInfo.name })
    switch (selectedBoxInfo.name) {
      case 'ICESat-2 Surface Fitter':
        reqParameterStore.setMissionValue('ICESat-2')
        reqParameterStore.setIceSat2API('atl03x-surface')
        reqParameterStore.setUseSurfaceFitAlgorithm(true)
        break
      case 'ICESat-2 Land and Ice':
        reqParameterStore.setMissionValue('ICESat-2')
        reqParameterStore.setIceSat2API('atl06sp')
        break
      case 'ICESat-2 Canopy Heights':
        reqParameterStore.setMissionValue('ICESat-2')
        reqParameterStore.setIceSat2API('atl03x-phoreal')
        reqParameterStore.setEnablePhoReal(true)
        break
      case 'ICESat-2 Coastal Bathymetry':
        reqParameterStore.setMissionValue('ICESat-2')
        reqParameterStore.setIceSat2API('atl24x')
        break
      case 'ICESat-2 Geolocated Photons':
        reqParameterStore.setMissionValue('ICESat-2')
        reqParameterStore.setIceSat2API('atl03x')
        break
      case 'ICESat-2 Inland Bodies of Water':
        //console.log("ICESat-2 Inland Bodies of Water selected.");
        // This is a special case, it uses the atl13x API
        reqParameterStore.setMissionValue('ICESat-2')
        reqParameterStore.setIceSat2API('atl13x')
        break
      case 'GEDI Biomass Density':
        reqParameterStore.setMissionValue('GEDI')
        reqParameterStore.setGediAPI('gedi04ap')
        break
      case 'GEDI Elevations and Canopies':
        reqParameterStore.setMissionValue('GEDI')
        reqParameterStore.setGediAPI('gedi02ap')
        break
      case 'GEDI Geolocated Waveforms':
        reqParameterStore.setMissionValue('GEDI')
        reqParameterStore.setGediAPI('gedi01bp')
        break
      default:
        logger.error('Unknown selection', { name: selectedBoxInfo.name })
        break
    }
    // console.log("GenUserOptions selection complete. BEFORE reqParameterStore.poly:", reqParameterStore.poly);
    // console.log("GenUserOptions selection complete. BEFORE reqParameterStore.missionValue:", reqParameterStore.missionValue);
    // console.log("GenUserOptions selection complete. BEFORE reqParameterStore.iceSat2SelectedAPI:", reqParameterStore.iceSat2SelectedAPI);
    if (
      !(
        reqParameterStore.getIceSat2API() == 'atl13x' &&
        reqParameterStore.getMissionValue() == 'ICESat-2'
      )
    ) {
      reqParameterStore.setPoly(savedPoly)
      reqParameterStore.setConvexHull(savedConvexHull)
    } else {
      // If the user selected the atl13x API, we need to reset the polygon and convex hull
      reqParameterStore.setPoly([])
      reqParameterStore.setConvexHull([])
    }
  }
  //console.log("GenUserOptions selection complete. AFTER reqParameterStore.poly:", reqParameterStore.poly);
}
onMounted(() => {
  // Sync selectedBox with current store state on mount
  syncSelectedBoxFromStore()
})

// Watch for API changes and sync selectedBox
watch(
  () => [
    reqParameterStore.getMissionValue(),
    reqParameterStore.getIceSat2API(),
    reqParameterStore.getGediAPI()
  ],
  () => {
    syncSelectedBoxFromStore()
  }
)
</script>

<template>
  <div class="sr-radio-box-container" id="sr-radio-box-container-gen">
    <p v-if="!defaultsStore.fetched" class="sr-radio-box-note" role="status">
      <i class="pi pi-lock" aria-hidden="true"></i>
      <template v-if="!authStore.authToken">Log in to choose a product.</template>
      <template v-else-if="defaultsStore.error">
        Failed to load product settings: {{ defaultsStore.error.message }}
        <button type="button" @click="defaultsStore.fetchDefaults()">Retry</button>
      </template>
      <template v-else>Loading product settings...</template>
    </p>
    <div
      v-for="box in boxes"
      :key="box.id"
      class="sr-radio-box"
      :class="{ selected: selectedBox === box.id, insensitive: !defaultsStore.fetched }"
      :aria-disabled="!defaultsStore.fetched"
      @click="selectBox(box.id)"
    >
      <img :src="box.image" :alt="box.name" class="sr-radio-box-image" />
      <div class="sr-radio-box-content">
        <h3>{{ box.name }}</h3>
        <p>{{ box.description }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sr-radio-box-container {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.sr-radio-box {
  display: flex;
  align-items: center;
  background-color: #2c2c2c;
  border: 2px solid #3a3a3a;
  border-radius: 0.5rem;
  cursor: pointer;
  transition: all 0.3s ease;
  padding: 0.75rem;
}

.sr-radio-box.selected {
  background-color: #3a3a3a;
  border-color: #a4deeb;
}

.sr-radio-box-image {
  width: 2.75rem;
  height: 2.75rem;
  margin-right: 1rem;
  object-fit: contain;
}

.sr-radio-box-content {
  display: flex;
  flex-direction: column;
}

.sr-radio-box-content h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 500;
}

.sr-radio-box-content p {
  margin: 0;
  font-size: 0.8rem;
  color: #a0a0a0;
}

.sr-radio-box.insensitive {
  opacity: 0.5;
  pointer-events: none;
}

.sr-radio-box-note {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0 0 0.25rem;
  font-size: 0.85rem;
  color: #a0a0a0;
}
</style>
