import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import api from '../../utils/api';

interface Helper {
  id: string;
  name: string;
  profile_image: string | null;
  helper_profile: {
    skills: string[];
    hourly_rate: number;
    location: string;
    bio: string;
  };
  average_rating: number | null;
  total_reviews: number;
}

export default function Home() {
  const router = useRouter();
  const [helpers, setHelpers] = useState<Helper[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showOnlineOnly, setShowOnlineOnly] = useState(false);

  const loadHelpers = async () => {
    try {
      const params = showOnlineOnly ? '?online_only=true' : '';
      const response = await api.get(`/helpers${params}`);
      setHelpers(response.data);
    } catch (error) {
      console.error('Error loading helpers:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHelpers();
  }, [showOnlineOnly]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadHelpers();
  }, []);

  const filteredHelpers = helpers.filter((helper) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const name = helper.name.toLowerCase();
    const skills = helper.helper_profile?.skills.join(' ').toLowerCase() || '';
    const location = helper.helper_profile?.location?.toLowerCase() || '';
    return name.includes(query) || skills.includes(query) || location.includes(query);
  });

  const renderHelper = ({ item }: { item: Helper }) => (
    <TouchableOpacity
      style={styles.helperCard}
      onPress={() => router.push(`/helper/${item.id}`)}
    >
      <View style={styles.helperHeader}>
        {item.profile_image ? (
          <Image source={{ uri: item.profile_image }} style={styles.helperImage} />
        ) : (
          <View style={[styles.helperImage, styles.placeholderImage]}>
            <Ionicons name="person" size={32} color="#999" />
          </View>
        )}
        <View style={styles.helperInfo}>
          <Text style={styles.helperName}>{item.name}</Text>
          <Text style={styles.helperLocation}>
            <Ionicons name="location" size={12} color="#666" />
            {' '}{item.helper_profile?.location || 'Location not specified'}
          </Text>
          <View style={styles.ratingContainer}>
            <Ionicons name="star" size={14} color="#FFB800" />
            <Text style={styles.ratingText}>
              {item.average_rating ? item.average_rating.toFixed(1) : 'New'}
            </Text>
            <Text style={styles.reviewsText}>({item.total_reviews} reviews)</Text>
          </View>
        </View>
        <View style={styles.rateContainer}>
          <Text style={styles.rateAmount}>${item.helper_profile?.hourly_rate || 0}</Text>
          <Text style={styles.rateLabel}>/hr</Text>
        </View>
      </View>
      {item.helper_profile?.skills && item.helper_profile.skills.length > 0 && (
        <View style={styles.skillsContainer}>
          {item.helper_profile.skills.slice(0, 3).map((skill, index) => (
            <View key={index} style={styles.skillBadge}>
              <Text style={styles.skillText}>{skill}</Text>
            </View>
          ))}
          {item.helper_profile.skills.length > 3 && (
            <Text style={styles.moreSkills}>+{item.helper_profile.skills.length - 3}</Text>
          )}
        </View>
      )}
      {item.helper_profile?.bio && (
        <Text style={styles.bio} numberOfLines={2}>
          {item.helper_profile.bio}
        </Text>
      )}
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Find Helpers</Text>
        <Text style={styles.subtitle}>Discover skilled helpers for your needs</Text>
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, skills, or location"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#999"
          />
        </View>
      </View>

      {filteredHelpers.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="people-outline" size={64} color="#ccc" />
          <Text style={styles.emptyText}>
            {searchQuery ? 'No helpers found' : 'No helpers available'}
          </Text>
          <Text style={styles.emptySubtext}>
            {searchQuery ? 'Try a different search' : 'Check back later'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredHelpers}
          renderItem={renderHelper}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}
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
    padding: 20,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  searchContainer: {
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 12,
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
  listContent: {
    padding: 16,
  },
  helperCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  helperHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  helperImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  placeholderImage: {
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  helperInfo: {
    flex: 1,
  },
  helperName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  helperLocation: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#000',
    marginLeft: 4,
  },
  reviewsText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  rateContainer: {
    alignItems: 'flex-end',
  },
  rateAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  rateLabel: {
    fontSize: 12,
    color: '#666',
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  skillBadge: {
    backgroundColor: '#E8F4FF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  skillText: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '500',
  },
  moreSkills: {
    fontSize: 12,
    color: '#666',
    alignSelf: 'center',
  },
  bio: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
});
