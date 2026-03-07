import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import api from '../../utils/api';
import { format } from 'date-fns';

interface Helper {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  profile_image: string | null;
  helper_profile: {
    skills: string[];
    hourly_rate: number;
    availability: string[];
    location: string;
    experience_level: string;
    bio: string;
  };
  average_rating: number | null;
  total_reviews: number;
}

interface Review {
  id: string;
  client_name: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export default function HelperDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [helper, setHelper] = useState<Helper | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingDate, setBookingDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  useEffect(() => {
    loadHelper();
    loadReviews();
  }, [id]);

  const loadHelper = async () => {
    try {
      const response = await api.get(`/helpers/${id}`);
      setHelper(response.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to load helper details');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const loadReviews = async () => {
    try {
      const response = await api.get(`/reviews/helper/${id}`);
      setReviews(response.data);
    } catch (error) {
      console.error('Error loading reviews:', error);
    }
  };

  const calculateHours = (start: string, end: string) => {
    const [startHour, startMin] = start.split(':').map(Number);
    const [endHour, endMin] = end.split(':').map(Number);
    return (endHour * 60 + endMin - (startHour * 60 + startMin)) / 60;
  };

  const handleBooking = async () => {
    if (!bookingDate || !startTime || !endTime) {
      Alert.alert('Error', 'Please fill in all booking fields');
      return;
    }

    const hours = calculateHours(startTime, endTime);
    if (hours <= 0) {
      Alert.alert('Error', 'End time must be after start time');
      return;
    }

    const totalCost = hours * (helper?.helper_profile.hourly_rate || 0);

    setBookingLoading(true);
    try {
      await api.post('/bookings', {
        helper_id: id,
        booking_date: bookingDate,
        start_time: startTime,
        end_time: endTime,
        hours,
        total_cost: totalCost,
      });
      setShowBookingModal(false);
      Alert.alert('Success', 'Booking created successfully!', [
        { text: 'OK', onPress: () => router.push('/(tabs)/bookings') },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to create booking');
    } finally {
      setBookingLoading(false);
    }
  };

  const startChat = () => {
    router.push(`/chat/${id}`);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!helper) {
    return null;
  }

  const hours = startTime && endTime ? calculateHours(startTime, endTime) : 0;
  const totalCost = hours > 0 ? hours * helper.helper_profile.hourly_rate : 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Helper Profile</Text>
        <TouchableOpacity onPress={startChat} style={styles.chatButton}>
          <Ionicons name="chatbubble-outline" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      <ScrollView>
        <View style={styles.profileSection}>
          {helper.profile_image ? (
            <Image source={{ uri: helper.profile_image }} style={styles.profileImage} />
          ) : (
            <View style={[styles.profileImage, styles.placeholderImage]}>
              <Ionicons name="person" size={50} color="#999" />
            </View>
          )}
          <Text style={styles.name}>{helper.name}</Text>
          <Text style={styles.location}>
            <Ionicons name="location" size={14} color="#666" /> {helper.helper_profile.location}
          </Text>
          <View style={styles.ratingContainer}>
            <Ionicons name="star" size={20} color="#FFB800" />
            <Text style={styles.ratingText}>
              {helper.average_rating ? helper.average_rating.toFixed(1) : 'New'}
            </Text>
            <Text style={styles.reviewsText}>({helper.total_reviews} reviews)</Text>
          </View>
          <View style={styles.levelBadge}>
            <Text style={styles.levelText}>
              {helper.helper_profile.experience_level.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Hourly Rate</Text>
          <View style={styles.rateCard}>
            <Text style={styles.rateAmount}>${helper.helper_profile.hourly_rate}</Text>
            <Text style={styles.rateLabel}>/hour</Text>
          </View>
        </View>

        {(helper.helper_profile.show_age || helper.helper_profile.show_height || helper.helper_profile.show_gender) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Personal Details</Text>
            <View style={styles.personalDetailsGrid}>
              {helper.helper_profile.show_age && helper.helper_profile.age && (
                <View style={styles.personalDetailCard}>
                  <Ionicons name="calendar-outline" size={20} color="#007AFF" />
                  <Text style={styles.personalDetailLabel}>Age</Text>
                  <Text style={styles.personalDetailValue}>{helper.helper_profile.age} years</Text>
                </View>
              )}
              {helper.helper_profile.show_height && helper.helper_profile.height && (
                <View style={styles.personalDetailCard}>
                  <Ionicons name="resize-outline" size={20} color="#007AFF" />
                  <Text style={styles.personalDetailLabel}>Height</Text>
                  <Text style={styles.personalDetailValue}>{helper.helper_profile.height}</Text>
                </View>
              )}
              {helper.helper_profile.show_gender && helper.helper_profile.gender && (
                <View style={styles.personalDetailCard}>
                  <Ionicons name="person-outline" size={20} color="#007AFF" />
                  <Text style={styles.personalDetailLabel}>Gender</Text>
                  <Text style={styles.personalDetailValue}>{helper.helper_profile.gender}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {helper.helper_profile.bio && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About</Text>
            <Text style={styles.bio}>{helper.helper_profile.bio}</Text>
          </View>
        )}

        {helper.helper_profile.skills.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Skills</Text>
            <View style={styles.skillsContainer}>
              {helper.helper_profile.skills.map((skill, index) => (
                <View key={index} style={styles.skillBadge}>
                  <Text style={styles.skillText}>{skill}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {helper.helper_profile.availability.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Availability</Text>
            {helper.helper_profile.availability.map((slot, index) => (
              <View key={index} style={styles.availabilityItem}>
                <Ionicons name="time-outline" size={16} color="#007AFF" />
                <Text style={styles.availabilityText}>{slot}</Text>
              </View>
            ))}
          </View>
        )}

        {helper.helper_profile.portfolio_images && helper.helper_profile.portfolio_images.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Portfolio</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.portfolioContainer}>
                {helper.helper_profile.portfolio_images.map((img, index) => (
                  <Image key={index} source={{ uri: img }} style={styles.portfolioImage} />
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        {reviews.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Reviews ({reviews.length})</Text>
            {reviews.map((review) => (
              <View key={review.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewerName}>{review.client_name}</Text>
                  <View style={styles.reviewRating}>
                    <Ionicons name="star" size={14} color="#FFB800" />
                    <Text style={styles.reviewRatingText}>{review.rating}</Text>
                  </View>
                </View>
                {review.comment && <Text style={styles.reviewComment}>{review.comment}</Text>}
                <Text style={styles.reviewDate}>
                  {format(new Date(review.created_at), 'MMM dd, yyyy')}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.bookButton} onPress={() => setShowBookingModal(true)}>
          <Ionicons name="calendar" size={20} color="#fff" />
          <Text style={styles.bookButtonText}>Book Now</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={showBookingModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowBookingModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Book {helper.name}</Text>
              <TouchableOpacity onPress={() => setShowBookingModal(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g., 2025-07-15"
                  value={bookingDate}
                  onChangeText={setBookingDate}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Start Time (HH:MM)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g., 09:00"
                  value={startTime}
                  onChangeText={setStartTime}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>End Time (HH:MM)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g., 17:00"
                  value={endTime}
                  onChangeText={setEndTime}
                />
              </View>

              {totalCost > 0 && (
                <View style={styles.costSummary}>
                  <Text style={styles.costLabel}>Total Cost</Text>
                  <Text style={styles.costAmount}>${totalCost.toFixed(2)}</Text>
                  <Text style={styles.costDetails}>
                    {hours.toFixed(1)} hours × ${helper.helper_profile.hourly_rate}/hr
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={[styles.confirmButton, bookingLoading && styles.confirmButtonDisabled]}
                onPress={handleBooking}
                disabled={bookingLoading}
              >
                {bookingLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.confirmButtonText}>Confirm Booking</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  chatButton: {
    padding: 4,
  },
  profileSection: {
    backgroundColor: '#fff',
    padding: 24,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 16,
  },
  placeholderImage: {
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 8,
  },
  location: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  ratingText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginLeft: 6,
  },
  reviewsText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 6,
  },
  levelBadge: {
    backgroundColor: '#E8F4FF',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
  },
  levelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  rateCard: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  rateAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  rateLabel: {
    fontSize: 16,
    color: '#666',
    marginLeft: 4,
  },
  bio: {
    fontSize: 15,
    lineHeight: 22,
    color: '#333',
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  skillBadge: {
    backgroundColor: '#E8F4FF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  skillText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  availabilityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  availabilityText: {
    fontSize: 15,
    color: '#333',
  },
  reviewCard: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  reviewerName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
  },
  reviewRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reviewRatingText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  reviewComment: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
    lineHeight: 20,
  },
  reviewDate: {
    fontSize: 12,
    color: '#999',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
  },
  bookButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  bookButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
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
  modalBody: {
    padding: 20,
  },
  inputContainer: {
    marginBottom: 20,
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
  costSummary: {
    backgroundColor: '#E8F4FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    alignItems: 'center',
  },
  costLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  costAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 4,
  },
  costDetails: {
    fontSize: 13,
    color: '#666',
  },
  confirmButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    minHeight: 56,
    justifyContent: 'center',
  },
  confirmButtonDisabled: {
    opacity: 0.6,
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  portfolioContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  portfolioImage: {
    width: 200,
    height: 150,
    borderRadius: 12,
  },
  personalDetailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  personalDetailCard: {
    flex: 1,
    minWidth: 100,
    backgroundColor: '#F9F9F9',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  personalDetailLabel: {
    fontSize: 13,
    color: '#666',
  },
  personalDetailValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
});
