import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  Image,
  Switch,
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import api from '../utils/api';
import * as ImagePicker from 'expo-image-picker';
import { WORK_CATEGORIES, CATEGORY_ICONS } from '../constants/categories';

export default function HelperProfileSetup() {
  const router = useRouter();
  const { user, updateUser } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [location, setLocation] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<string>('');
  const [bio, setBio] = useState('');
  const [availability, setAvailability] = useState<string[]>([]);
  const [availabilityInput, setAvailabilityInput] = useState('');
  const [portfolioImages, setPortfolioImages] = useState<string[]>([]);
  
  // Personal details
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [gender, setGender] = useState('');
  
  // Privacy settings
  const [showAge, setShowAge] = useState(false);
  const [showHeight, setShowHeight] = useState(false);
  const [showGender, setShowGender] = useState(false);
  
  // Category selection
  const [category, setCategory] = useState('');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');

  useEffect(() => {
    requestPermissions();
  }, []);

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photos to upload images');
    }
  };

  useEffect(() => {
    if (user?.helper_profile) {
      const profile = user.helper_profile;
      setSkills(profile.skills || []);
      setHourlyRate(profile.hourly_rate?.toString() || '');
      setLocation(profile.location || '');
      setExperienceLevel(profile.experience_level || '');
      setBio(profile.bio || '');
      setAvailability(profile.availability || []);
      setPortfolioImages(profile.portfolio_images || []);
      setCategory(profile.category || '');
      
      // Personal details
      setAge(profile.age?.toString() || '');
      setHeight(profile.height || '');
      setGender(profile.gender || '');
      
      // Privacy settings
      setShowAge(profile.show_age || false);
      setShowHeight(profile.show_height || false);
      setShowGender(profile.show_gender || false);
    }
  }, [user]);

  const filteredCategories = WORK_CATEGORIES.filter(cat =>
    cat.toLowerCase().includes(categorySearch.toLowerCase())
  );

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setPortfolioImages([...portfolioImages, base64Image]);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const removeImage = (index: number) => {
    setPortfolioImages(portfolioImages.filter((_, i) => i !== index));
  };

  const addSkill = () => {
    if (skillInput.trim() && !skills.includes(skillInput.trim())) {
      setSkills([...skills, skillInput.trim()]);
      setSkillInput('');
    }
  };

  const removeSkill = (skill: string) => {
    setSkills(skills.filter((s) => s !== skill));
  };

  const addAvailability = () => {
    if (availabilityInput.trim() && !availability.includes(availabilityInput.trim())) {
      setAvailability([...availability, availabilityInput.trim()]);
      setAvailabilityInput('');
    }
  };

  const removeAvailability = (item: string) => {
    setAvailability(availability.filter((a) => a !== item));
  };

  const handleSave = async () => {
    if (!hourlyRate || !location || !experienceLevel || !category) {
      Alert.alert('Error', 'Please fill in all required fields including work category');
      return;
    }

    if (skills.length === 0) {
      Alert.alert('Error', 'Please add at least one skill');
      return;
    }

    setLoading(true);
    try {
      const response = await api.put('/users/helper-profile', {
        skills,
        hourly_rate: parseFloat(hourlyRate),
        availability,
        location,
        experience_level: experienceLevel,
        bio,
        portfolio_images: portfolioImages,
        category,
        age: age ? parseInt(age) : null,
        height: height || null,
        gender: gender || null,
        show_age: showAge,
        show_height: showHeight,
        show_gender: showGender,
      });
      updateUser(response.data);
      Alert.alert('Success', 'Helper profile updated successfully', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const experienceLevels = ['beginner', 'intermediate', 'expert'];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#000" />
          </TouchableOpacity>
          <Text style={styles.title}>Helper Profile</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Work Category *</Text>
            <TouchableOpacity
              style={styles.categorySelector}
              onPress={() => setShowCategoryModal(true)}
            >
              {category ? (
                <View style={styles.categorySelected}>
                  <Ionicons
                    name={CATEGORY_ICONS[category] as any || 'briefcase'}
                    size={24}
                    color="#007AFF"
                  />
                  <Text style={styles.categorySelectedText}>{category}</Text>
                </View>
              ) : (
                <Text style={styles.categorySelectorPlaceholder}>Select your profession</Text>
              )}
              <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Skills *</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={[styles.input, styles.inputFlex]}
                placeholder="Add a skill"
                value={skillInput}
                onChangeText={setSkillInput}
                onSubmitEditing={addSkill}
              />
              <TouchableOpacity style={styles.addButton} onPress={addSkill}>
                <Ionicons name="add" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <View style={styles.tagContainer}>
              {skills.map((skill, index) => (
                <View key={index} style={styles.tag}>
                  <Text style={styles.tagText}>{skill}</Text>
                  <TouchableOpacity onPress={() => removeSkill(skill)}>
                    <Ionicons name="close-circle" size={18} color="#007AFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Hourly Rate (USD) *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your hourly rate"
              value={hourlyRate}
              onChangeText={setHourlyRate}
              keyboardType="decimal-pad"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Location *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your location"
              value={location}
              onChangeText={setLocation}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Experience Level *</Text>
            <View style={styles.experienceButtons}>
              {experienceLevels.map((level) => (
                <TouchableOpacity
                  key={level}
                  style={[
                    styles.experienceButton,
                    experienceLevel === level && styles.experienceButtonActive,
                  ]}
                  onPress={() => setExperienceLevel(level)}
                >
                  <Text
                    style={[
                      styles.experienceText,
                      experienceLevel === level && styles.experienceTextActive,
                    ]}
                  >
                    {level.charAt(0).toUpperCase() + level.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Availability</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={[styles.input, styles.inputFlex]}
                placeholder="e.g., Monday 9-5"
                value={availabilityInput}
                onChangeText={setAvailabilityInput}
                onSubmitEditing={addAvailability}
              />
              <TouchableOpacity style={styles.addButton} onPress={addAvailability}>
                <Ionicons name="add" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <View style={styles.tagContainer}>
              {availability.map((item, index) => (
                <View key={index} style={styles.tag}>
                  <Text style={styles.tagText}>{item}</Text>
                  <TouchableOpacity onPress={() => removeAvailability(item)}>
                    <Ionicons name="close-circle" size={18} color="#007AFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bio</Text>
            <TextInput
              style={[styles.input, styles.bioInput]}
              placeholder="Tell clients about yourself and your experience"
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Personal Details (Optional)</Text>
            <Text style={styles.sectionSubtitle}>Control what clients can see</Text>
            
            <View style={styles.personalDetailItem}>
              <View style={styles.personalDetailInputGroup}>
                <Text style={styles.label}>Age</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your age"
                  value={age}
                  onChangeText={setAge}
                  keyboardType="number-pad"
                />
              </View>
              <View style={styles.visibilityControl}>
                <Text style={styles.visibilityLabel}>Show on profile</Text>
                <Switch
                  value={showAge}
                  onValueChange={setShowAge}
                  trackColor={{ false: '#E5E5E5', true: '#34C759' }}
                  thumbColor="#fff"
                />
              </View>
            </View>

            <View style={styles.personalDetailItem}>
              <View style={styles.personalDetailInputGroup}>
                <Text style={styles.label}>Height</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g., 5'8'' or 172 cm"
                  value={height}
                  onChangeText={setHeight}
                />
              </View>
              <View style={styles.visibilityControl}>
                <Text style={styles.visibilityLabel}>Show on profile</Text>
                <Switch
                  value={showHeight}
                  onValueChange={setShowHeight}
                  trackColor={{ false: '#E5E5E5', true: '#34C759' }}
                  thumbColor="#fff"
                />
              </View>
            </View>

            <View style={styles.personalDetailItem}>
              <View style={styles.personalDetailInputGroup}>
                <Text style={styles.label}>Gender</Text>
                <View style={styles.genderButtons}>
                  {['Male', 'Female', 'Other', 'Prefer not to say'].map((option) => (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.genderButton,
                        gender === option && styles.genderButtonActive,
                      ]}
                      onPress={() => setGender(option)}
                    >
                      <Text
                        style={[
                          styles.genderButtonText,
                          gender === option && styles.genderButtonTextActive,
                        ]}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <View style={styles.visibilityControl}>
                <Text style={styles.visibilityLabel}>Show on profile</Text>
                <Switch
                  value={showGender}
                  onValueChange={setShowGender}
                  trackColor={{ false: '#E5E5E5', true: '#34C759' }}
                  thumbColor="#fff"
                />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Portfolio Images</Text>
            <Text style={styles.sectionSubtitle}>Add photos to showcase your work</Text>
            <TouchableOpacity style={styles.addImageButton} onPress={pickImage}>
              <Ionicons name="camera" size={24} color="#007AFF" />
              <Text style={styles.addImageText}>Add Image</Text>
            </TouchableOpacity>
            {portfolioImages.length > 0 && (
              <View style={styles.imagesGrid}>
                {portfolioImages.map((img, index) => (
                  <View key={index} style={styles.imageContainer}>
                    <Image source={{ uri: img }} style={styles.portfolioImage} />
                    <TouchableOpacity
                      style={styles.removeImageButton}
                      onPress={() => removeImage(index)}
                    >
                      <Ionicons name="close-circle" size={24} color="#FF3B30" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[styles.saveButton, loading && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>Save Profile</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={showCategoryModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Work Category</Text>
              <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search categories..."
                value={categorySearch}
                onChangeText={setCategorySearch}
                autoFocus
              />
            </View>

            <FlatList
              data={filteredCategories}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.categoryItem}
                  onPress={() => {
                    setCategory(item);
                    setShowCategoryModal(false);
                    setCategorySearch('');
                  }}
                >
                  <Ionicons
                    name={CATEGORY_ICONS[item] as any || 'briefcase'}
                    size={24}
                    color="#007AFF"
                  />
                  <Text style={styles.categoryItemText}>{item}</Text>
                  {category === item && (
                    <Ionicons name="checkmark" size={24} color="#34C759" />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  backButton: {
    padding: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  placeholder: {
    width: 32,
  },
  scrollContent: {
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#000',
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  bioInput: {
    height: 120,
    paddingTop: 16,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  inputFlex: {
    flex: 1,
  },
  addButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    width: 56,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    gap: 8,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F4FF',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  tagText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  experienceButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  experienceButton: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  experienceButtonActive: {
    backgroundColor: '#E8F4FF',
    borderColor: '#007AFF',
  },
  experienceText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  experienceTextActive: {
    color: '#007AFF',
  },
  saveButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
    minHeight: 56,
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  addImageButton: {
    backgroundColor: '#E8F4FF',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
  },
  addImageText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  imagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
  },
  imageContainer: {
    position: 'relative',
    width: 100,
    height: 100,
  },
  portfolioImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  personalDetailItem: {
    marginBottom: 24,
  },
  personalDetailInputGroup: {
    marginBottom: 12,
  },
  visibilityControl: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
    padding: 12,
  },
  visibilityLabel: {
    fontSize: 14,
    color: '#666',
  },
  genderButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  genderButton: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  genderButtonActive: {
    backgroundColor: '#E8F4FF',
    borderColor: '#007AFF',
  },
  genderButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  genderButtonTextActive: {
    color: '#007AFF',
  },
  categorySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  categorySelected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  categorySelectedText: {
    fontSize: 16,
    color: '#000',
    fontWeight: '500',
  },
  categorySelectorPlaceholder: {
    fontSize: 16,
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 12,
    margin: 16,
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
    gap: 12,
  },
  categoryItemText: {
    flex: 1,
    fontSize: 16,
    color: '#000',
  },
});
